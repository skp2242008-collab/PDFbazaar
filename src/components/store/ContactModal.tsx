"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Loader2, Send, X } from "lucide-react";

export default function ContactModal({ onClose }: { onClose: () => void }) {
  const [mounted, setMounted] = useState(false);
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    setMounted(true);
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, message }),
      });
      const text = await res.text();
      let data: { message?: string; error?: string } = {};
      try {
        data = JSON.parse(text) as { message?: string; error?: string };
      } catch {
        throw new Error(`Unexpected server response (${res.status})`);
      }
      if (!res.ok) {
        throw new Error(data.error || "Could not send your message");
      }
      setStatus({
        type: "success",
        text: data.message || "Thank you! Your message has been received.",
      });
      setEmail("");
      setMessage("");
    } catch (err) {
      setStatus({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to send message",
      });
    } finally {
      setSubmitting(false);
    }
  }

  if (!mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#112D4E]/65 p-3 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-modal-heading"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-md rounded-2xl border border-[#DBE2EF] bg-[#F9F7F7] p-4 shadow-2xl sm:p-7">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close contact dialog"
          className="absolute right-3 top-3 rounded-lg p-1.5 text-[#3F72AF] hover:bg-[#DBE2EF] hover:text-[#112D4E]"
        >
          <X className="h-5 w-5" />
        </button>

        <h2
          id="contact-modal-heading"
          className="text-lg font-bold text-[#112D4E] sm:text-xl"
        >
          Contact Us
        </h2>

        <form onSubmit={handleSubmit} className="mt-3.5 space-y-3.5">
          <div>
            <label
              htmlFor="contact-modal-email"
              className="block text-xs font-semibold uppercase tracking-wide text-[#112D4E]/75"
            >
              Email
            </label>
            <input
              id="contact-modal-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1 w-full rounded-xl border border-[#DBE2EF] bg-white px-3 py-2 text-sm text-[#112D4E] outline-none focus:border-[#3F72AF] focus:ring-2 focus:ring-[#3F72AF]/20"
            />
          </div>

          <div>
            <label
              htmlFor="contact-modal-message"
              className="block text-xs font-semibold uppercase tracking-wide text-[#112D4E]/75"
            >
              Message
            </label>
            <textarea
              id="contact-modal-message"
              required
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Kya chahiye?"
              className="mt-1 w-full rounded-xl border border-[#DBE2EF] bg-white px-3 py-2 text-sm text-[#112D4E] outline-none focus:border-[#3F72AF] focus:ring-2 focus:ring-[#3F72AF]/20"
            />
          </div>

          {status && (
            <div
              role="status"
              className={`rounded-xl px-3.5 py-2.5 text-sm ${
                status.type === "success"
                  ? "border border-[#3F72AF]/30 bg-[#DBE2EF] text-[#112D4E]"
                  : "border border-red-200 bg-red-50 text-red-700"
              }`}
            >
              {status.text}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#3F72AF] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#112D4E] disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Sending...
              </>
            ) : (
              <>
                <Send className="h-4 w-4" />
                Send
              </>
            )}
          </button>
        </form>
      </div>
    </div>,
    document.body
  );
}
