"use client";

import React, { useState } from "react";
import { Loader2, MailCheck } from "lucide-react";

export function ResendLinkForm({
  heading = "Resend Guest Download Link",
  description = "Enter the email address you used during checkout. If paid orders exist for it, we will send fresh download links to your inbox.",
}: {
  heading?: string;
  description?: string;
}) {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/orders/resend-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Could not process request");
      }
      setMessage(
        data.message ||
          "If paid orders exist for this email address, fresh download links have been sent to your inbox."
      );
      setEmail("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-2xl border border-[#DBE2EF] bg-white p-4 shadow-xs sm:p-8">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#DBE2EF] text-[#112D4E]">
          <MailCheck className="h-5 w-5 text-[#3F72AF]" aria-hidden="true" />
        </span>
        <h1 className="text-lg font-bold text-[#112D4E] sm:text-xl">{heading}</h1>
      </div>

      <p className="mt-2 text-sm text-[#112D4E]/75">{description}</p>

      <form onSubmit={handleSubmit} className="mt-4 space-y-3.5 sm:mt-5 sm:space-y-4">
        <div>
          <label
            htmlFor="resend-email"
            className="block text-xs font-semibold uppercase tracking-wide text-[#112D4E]/75"
          >
            Checkout Email Address
          </label>
          <input
            id="resend-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="mt-1 w-full rounded-xl border border-[#DBE2EF] bg-[#F9F7F7] px-3.5 py-2.5 text-sm text-[#112D4E] outline-none focus:border-[#3F72AF] focus:bg-white focus:ring-2 focus:ring-[#3F72AF]/20"
          />
        </div>

        {message && (
          <div
            role="status"
            className="rounded-xl border border-[#3F72AF]/25 bg-[#DBE2EF]/50 px-3.5 py-2.5 text-sm text-[#112D4E]"
          >
            {message}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#3F72AF] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#112D4E] disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Sending...
            </>
          ) : (
            "Send Fresh Download Link"
          )}
        </button>
      </form>
    </div>
  );
}
