"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";

function CheckoutStatusContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, refreshCart } = useApp();
  const orderId = searchParams.get("orderId") || "";

  const [status, setStatus] = useState<
    "verifying" | "successful" | "pending" | "failed" | "error"
  >("verifying");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!orderId) {
      setStatus("error");
      setErrorMsg("Missing order ID.");
      return;
    }

    fetch("/api/payments/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId }),
    })
      .then(async (res) => {
        const data = (await res.json()) as {
          status?: "successful" | "pending" | "failed" | "refunded";
          guestAccessToken?: string;
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || "Unable to verify payment");
        }
        if (data.status === "successful") {
          setStatus("successful");
          await refreshCart();
          if (user) {
            router.replace(
              `/purchases?success=1&orderId=${encodeURIComponent(orderId)}`
            );
          } else if (data.guestAccessToken) {
            router.replace(
              `/orders/guest?token=${encodeURIComponent(data.guestAccessToken)}`
            );
          }
        } else if (data.status === "pending") {
          setStatus("pending");
        } else {
          setStatus("failed");
        }
      })
      .catch((err) => {
        setStatus("error");
        setErrorMsg(err instanceof Error ? err.message : "Verification error");
      });
  }, [orderId, user, router, refreshCart]);

  return (
    <div className="mx-auto max-w-lg px-4 py-14 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
        {status === "verifying" && (
          <>
            <Loader2 className="mx-auto h-10 w-10 animate-spin text-blue-600" />
            <h1 className="mt-4 text-xl font-bold text-slate-900">
              Verifying Your Payment...
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Please wait while we confirm order {orderId} with the payment
              gateway.
            </p>
          </>
        )}

        {status === "successful" && (
          <>
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
            <h1 className="mt-4 text-xl font-bold text-slate-900">
              Payment Confirmed!
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Check your email for your secure download link, or sign in to view
              My Purchases.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link
                href="/orders/resend"
                className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Resend Download Link
              </Link>
              <Link
                href="/"
                className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Back to Store
              </Link>
            </div>
          </>
        )}

        {(status === "pending" || status === "failed" || status === "error") && (
          <>
            <AlertCircle className="mx-auto h-12 w-12 text-amber-600" />
            <h1 className="mt-4 text-xl font-bold text-slate-900">
              {status === "pending"
                ? "Payment Still Pending"
                : "Payment Not Completed"}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {errorMsg ||
                `Order ${orderId} is currently ${status}. No files are unlocked until payment succeeds.`}
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link
                href="/cart"
                className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Return to Cart
              </Link>
              <Link
                href="/"
                className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Browse Store
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function CheckoutStatusPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-72 items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
        </div>
      }
    >
      <CheckoutStatusContent />
    </Suspense>
  );
}
