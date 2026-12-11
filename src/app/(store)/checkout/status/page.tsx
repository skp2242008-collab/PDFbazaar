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
    <div className="mx-auto max-w-lg px-2.5 py-6 sm:px-6 sm:py-14">
      <div className="rounded-2xl border border-[#DBE2EF] bg-white p-5 text-center shadow-xs sm:p-8">
        {status === "verifying" && (
          <>
            <Loader2 className="mx-auto h-10 w-10 animate-spin text-[#3F72AF]" />
            <h1 className="mt-4 text-lg font-bold text-[#112D4E] sm:text-xl">
              Verifying Your Payment...
            </h1>
            <p className="mt-1 text-sm text-[#112D4E]/75">
              Please wait while we confirm order {orderId} with the payment
              gateway.
            </p>
          </>
        )}

        {status === "successful" && (
          <>
            <CheckCircle2 className="mx-auto h-12 w-12 text-[#3F72AF]" />
            <h1 className="mt-4 text-lg font-bold text-[#112D4E] sm:text-xl">
              Payment Confirmed!
            </h1>
            <p className="mt-1 text-sm text-[#112D4E]/75">
              Check your email for your secure download link, or sign in to view
              My Purchases.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2.5 sm:mt-6 sm:gap-3">
              <Link
                href="/orders/resend"
                className="rounded-xl bg-[#3F72AF] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#112D4E]"
              >
                Resend Download Link
              </Link>
              <Link
                href="/"
                className="rounded-xl border border-[#DBE2EF] px-4 py-2.5 text-sm font-semibold text-[#112D4E] hover:bg-[#F9F7F7]"
              >
                Back to Store
              </Link>
            </div>
          </>
        )}

        {(status === "pending" || status === "failed" || status === "error") && (
          <>
            <AlertCircle className="mx-auto h-12 w-12 text-[#3F72AF]" />
            <h1 className="mt-4 text-lg font-bold text-[#112D4E] sm:text-xl">
              {status === "pending"
                ? "Payment Still Pending"
                : "Payment Not Completed"}
            </h1>
            <p className="mt-1 text-sm text-[#112D4E]/75">
              {errorMsg ||
                `Order ${orderId} is currently ${status}. No files are unlocked until payment succeeds.`}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2.5 sm:mt-6 sm:gap-3">
              <Link
                href="/cart"
                className="rounded-xl bg-[#3F72AF] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#112D4E]"
              >
                Return to Cart
              </Link>
              <Link
                href="/"
                className="rounded-xl border border-[#DBE2EF] px-4 py-2.5 text-sm font-semibold text-[#112D4E] hover:bg-[#F9F7F7]"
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
          <Loader2 className="h-7 w-7 animate-spin text-[#3F72AF]" />
        </div>
      }
    >
      <CheckoutStatusContent />
    </Suspense>
  );
}
