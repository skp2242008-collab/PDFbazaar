"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  FileText,
  Loader2,
  Lock,
  ShieldCheck,
  X,
} from "lucide-react";
import type { SessionUser } from "@/lib/auth/session";
import type { PublicProductItem } from "@/lib/queries/catalog";
import { formatINR, optimizePreviewUrl } from "@/lib/utils";

declare global {
  interface Window {
    Cashfree?: (opts: { mode: string }) => {
      checkout: (opts: {
        paymentSessionId: string;
        redirectTarget?: string;
      }) => Promise<{ error?: { message?: string }; paymentDetails?: unknown }>;
    };
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

function loadExternalScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.body.appendChild(script);
  });
}

export default function CheckoutModal({
  items,
  user,
  onClose,
  onSuccess,
}: {
  items: PublicProductItem[];
  user: SessionUser | null;
  onClose: () => void;
  onSuccess: () => Promise<void>;
}) {
  const router = useRouter();
  const [email, setEmail] = useState(user?.email || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const originalTotal = items.reduce((sum, item) => sum + item.price, 0);
  const total = items.reduce((sum, item) => sum + item.discountedPrice, 0);
  const savings = Math.max(0, Math.round((originalTotal - total) * 100) / 100);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !loading) onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [loading, onClose]);

  async function verifyAndRedirect(payload: {
    orderId: string;
    gatewayOrderId?: string;
    paymentId?: string;
    signature?: string;
  }) {
    const verifyRes = await fetch("/api/payments/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const verified = (await verifyRes.json()) as {
      status?: string;
      guestAccessToken?: string;
      error?: string;
    };

    if (!verifyRes.ok) {
      throw new Error(verified.error || "Payment verification failed");
    }

    if (verified.status === "successful") {
      await onSuccess();
      if (user) {
        router.push(
          `/purchases?success=1&orderId=${encodeURIComponent(payload.orderId)}`
        );
      } else if (verified.guestAccessToken) {
        router.push(
          `/orders/guest?token=${encodeURIComponent(verified.guestAccessToken)}`
        );
      } else {
        router.push(
          `/checkout/status?orderId=${encodeURIComponent(payload.orderId)}`
        );
      }
      return;
    }

    router.push(
      `/checkout/status?orderId=${encodeURIComponent(payload.orderId)}`
    );
  }

  async function handleProceed(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setError(null);

    const targetEmail = (user?.email || email).trim();
    if (!targetEmail || !targetEmail.includes("@")) {
      setError("Please enter a valid email address for your download link.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productIds: items.map((i) => i._id),
          email: targetEmail,
        }),
      });

      const data = (await res.json()) as {
        orderId?: string;
        error?: string;
        checkout?: {
          checkoutMode: "cashfree" | "razorpay";
          gatewayOrderId: string;
          clientPayload: Record<string, unknown>;
        };
      };

      if (!res.ok || !data.checkout || !data.orderId) {
        throw new Error(data.error || "Unable to initiate checkout");
      }

      const { checkout, orderId } = data;

      if (checkout.checkoutMode === "cashfree") {
        await loadExternalScript("https://sdk.cashfree.com/js/v3/cashfree.js");
        if (!window.Cashfree) {
          throw new Error("Cashfree SDK failed to initialize");
        }
        const envMode =
          String(checkout.clientPayload.env || "sandbox") === "production"
            ? "production"
            : "sandbox";
        const cashfree = window.Cashfree({ mode: envMode });
        const result = await cashfree.checkout({
          paymentSessionId: String(checkout.clientPayload.paymentSessionId),
          redirectTarget: "_modal",
        });

        if (result?.error) {
          throw new Error(
            result.error.message || "Payment was cancelled or failed"
          );
        }

        await verifyAndRedirect({
          orderId,
          gatewayOrderId: checkout.gatewayOrderId,
        });
      } else {
        await loadExternalScript("https://checkout.razorpay.com/v1/checkout.js");
        if (!window.Razorpay) {
          throw new Error("Razorpay Checkout SDK failed to initialize");
        }

        await new Promise<void>((resolve, reject) => {
          const rzp = new window.Razorpay!({
            key: String(checkout.clientPayload.keyId),
            amount: Number(checkout.clientPayload.amountPaise),
            currency: "INR",
            name: "PDFBazaar",
            description:
              items.length === 1
                ? items[0].title
                : `${items.length} Digital Products`,
            order_id: String(checkout.clientPayload.razorpayOrderId),
            prefill: { email: targetEmail },
            theme: { color: "#3F72AF" },
            handler: async (response: {
              razorpay_payment_id: string;
              razorpay_order_id: string;
              razorpay_signature: string;
            }) => {
              try {
                await verifyAndRedirect({
                  orderId,
                  gatewayOrderId: response.razorpay_order_id,
                  paymentId: response.razorpay_payment_id,
                  signature: response.razorpay_signature,
                });
                resolve();
              } catch (err) {
                reject(err);
              }
            },
            modal: {
              ondismiss: () => {
                reject(new Error("Payment window closed before completion"));
              },
            },
          });
          rzp.open();
        });
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Checkout could not be completed"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#112D4E]/70 p-2 backdrop-blur-xs sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
    >
      <div className="relative grid max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-[#DBE2EF] bg-[#F9F7F7] shadow-2xl md:grid-cols-12 md:overflow-hidden">
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          aria-label="Close checkout"
          className="absolute right-2.5 top-2.5 z-20 rounded-full bg-white/90 p-1.5 text-[#112D4E] shadow-sm hover:bg-white md:bg-white/15 md:text-white md:hover:bg-white/25 md:hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Left Column: Contact & Payment */}
        <div className="flex flex-col justify-between p-4 sm:p-7 md:col-span-7">
          <div>
            <nav
              aria-label="Checkout steps"
              className="flex items-center gap-1.5 text-xs font-medium text-[#112D4E]/70"
            >
              <span>Cart</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="font-semibold text-[#112D4E]">Information</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Payment</span>
            </nav>

            <h2
              id="checkout-modal-title"
              className="mt-2.5 text-lg font-extrabold text-[#112D4E] sm:mt-3 sm:text-xl"
            >
              Contact Information
            </h2>
            <p className="mt-1 text-xs text-[#112D4E]/70">
              {user
                ? "Your files unlock immediately under My Purchases after verification."
                : "Enter your email address to receive your instant secure download link."}
            </p>

            <form onSubmit={handleProceed} className="mt-4 space-y-3.5 sm:mt-5 sm:space-y-4">
              {user ? (
                <div className="rounded-xl border border-[#DBE2EF] bg-white px-3.5 py-2.5 text-sm text-[#112D4E] shadow-2xs sm:px-4 sm:py-3">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-[#3F72AF]">
                    Signed-in Account
                  </div>
                  <div className="mt-0.5 font-semibold text-[#112D4E]">
                    {user.email}
                  </div>
                </div>
              ) : (
                <div>
                  <label
                    htmlFor="guest-checkout-email"
                    className="block text-[11px] font-semibold uppercase tracking-wide text-[#112D4E]/75"
                  >
                    Email ID
                  </label>
                  <input
                    id="guest-checkout-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="mt-1.5 w-full rounded-xl border border-[#DBE2EF] bg-white px-3.5 py-2.5 text-sm text-[#112D4E] shadow-2xs outline-none focus:border-[#3F72AF] focus:ring-2 focus:ring-[#3F72AF]/20"
                  />
                </div>
              )}

              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[#112D4E]/75">
                  Payment Methods Supported
                </div>
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  {["UPI / GPay", "Cards", "NetBanking"].map((method) => (
                    <div
                      key={method}
                      className="rounded-xl border border-[#DBE2EF] bg-white px-2 py-2 text-center text-[11px] font-semibold text-[#112D4E] shadow-2xs sm:px-3 sm:text-xs"
                    >
                      {method}
                    </div>
                  ))}
                </div>
                <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-[#112D4E]/75">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#3F72AF]" />
                  All transactions are encrypted &amp; verified server-side.
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#3F72AF] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#112D4E] disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Opening Gateway...
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" />
                    Continue to Payment • {formatINR(total)}
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

        {/* Right Column: Navy Order Summary Panel */}
        <div className="relative flex flex-col justify-between overflow-hidden bg-[#112D4E] p-4 text-white sm:p-7 md:col-span-5">
          {/* Subtle decorative watermark */}
          <svg
            aria-hidden="true"
            viewBox="0 0 200 200"
            className="pointer-events-none absolute -bottom-16 -right-16 h-64 w-64 text-[#DBE2EF]/[0.12]"
          >
            <circle
              cx="100"
              cy="100"
              r="85"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeDasharray="6 6"
            />
            <circle
              cx="100"
              cy="100"
              r="60"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <circle
              cx="100"
              cy="100"
              r="35"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
          </svg>

          <div className="relative z-10">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#DBE2EF]">
              Order Summary ({items.length})
            </h3>

            <div className="mt-3.5 max-h-48 space-y-2.5 overflow-y-auto pr-1 sm:mt-4 sm:max-h-52 sm:space-y-3">
              {items.map((item) => {
                const thumb = item.previewImages[0];
                return (
                  <div
                    key={item._id}
                    className="flex items-center gap-3 rounded-xl bg-white/10 p-2.5"
                  >
                    <div className="h-11 w-13 shrink-0 overflow-hidden rounded-lg bg-white/10 sm:h-12 sm:w-14">
                      {thumb ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={optimizePreviewUrl(thumb.url, 200)}
                          alt={thumb.alt || item.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[#DBE2EF]">
                          <FileText className="h-5 w-5" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-white">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-[#DBE2EF]">
                        {item.category.name} • {item.type.name}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-bold tabular-nums text-white">
                      {formatINR(item.discountedPrice)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="relative z-10 mt-5 space-y-2 border-t border-white/15 pt-4 text-xs sm:mt-6 sm:space-y-2.5">
            <div className="flex justify-between text-[#F9F7F7]/80">
              <span className="uppercase tracking-wide">Price</span>
              <span className="font-medium tabular-nums text-white">
                {formatINR(originalTotal)}
              </span>
            </div>
            {savings > 0 && (
              <div className="flex justify-between text-[#DBE2EF]">
                <span className="uppercase tracking-wide">Discount</span>
                <span className="font-medium tabular-nums">
                  -{formatINR(savings)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-[#F9F7F7]/80">
              <span className="uppercase tracking-wide">Delivery</span>
              <span className="font-medium text-[#DBE2EF]">
                Instant Digital
              </span>
            </div>
            <div className="flex justify-between border-t border-white/15 pt-3 text-base font-extrabold text-white">
              <span className="uppercase tracking-wide">Total</span>
              <span className="tabular-nums text-[#DBE2EF]">
                {formatINR(total)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
