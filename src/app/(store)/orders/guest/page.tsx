"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Loader2,
} from "lucide-react";
import { ResendLinkForm } from "@/components/store/ResendLinkForm";
import { formatBytes, formatINR } from "@/lib/utils";
import { useApp } from "@/components/providers/AppProvider";

interface GuestOrderData {
  orderId: string;
  email: string;
  totalAmount: number;
  createdAt: string;
  items: Array<{
    productId: string;
    title: string;
    slug: string;
    finalPrice: number;
    files: Array<{
      _id: string;
      fileName: string;
      mimeType: string;
      size: number;
    }>;
  }>;
}

function GuestOrderContent() {
  const searchParams = useSearchParams();
  const { showToast } = useApp();
  const token = searchParams.get("token") || "";

  const [loading, setLoading] = useState(true);
  const [order, setOrder] = useState<GuestOrderData | null>(null);
  const [expired, setExpired] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setErrorMsg("Missing access link token.");
      setLoading(false);
      return;
    }

    fetch(`/api/orders/guest?token=${encodeURIComponent(token)}`, {
      cache: "no-store",
    })
      .then(async (res) => {
        const data = (await res.json()) as {
          valid?: boolean;
          expired?: boolean;
          order?: GuestOrderData;
          error?: string;
        };
        if (res.ok && data.valid && data.order) {
          setOrder(data.order);
        } else {
          setExpired(Boolean(data.expired));
          setErrorMsg(
            data.error || "This download link is invalid or has expired."
          );
        }
      })
      .catch(() => setErrorMsg("Unable to verify your download link."))
      .finally(() => setLoading(false));
  }, [token]);

  async function handleDownload(productId: string, fileId: string) {
    if (!order) return;
    setDownloadingKey(fileId);
    try {
      const res = await fetch("/api/downloads/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: order.orderId,
          productId,
          fileId,
          guestToken: token,
        }),
      });
      const data = (await res.json()) as {
        downloadUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.downloadUrl) {
        throw new Error(data.error || "Download failed");
      }
      window.location.href = data.downloadUrl;
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Download failed");
    } finally {
      setDownloadingKey(null);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-72 items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-[#3F72AF]" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-lg px-2.5 py-6 sm:px-6 sm:py-12">
        <div className="mb-5 rounded-2xl border border-[#3F72AF]/30 bg-[#DBE2EF]/50 p-4 text-[#112D4E] sm:mb-6 sm:p-5">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#3F72AF]" />
            <div>
              <h2 className="font-bold">
                {expired ? "Your Download Link Has Expired" : "Link Unavailable"}
              </h2>
              <p className="mt-1 text-sm text-[#112D4E]/75">
                {errorMsg ||
                  "For your security, guest access links expire automatically."}
              </p>
            </div>
          </div>
        </div>
        <ResendLinkForm
          heading="Get a Fresh Download Link"
          description="Enter the email address used at checkout and we will immediately email you a fresh link."
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-2.5 py-5 sm:px-6 sm:py-10">
      <div className="rounded-2xl border border-[#112D4E]/20 bg-[#112D4E] p-4 text-white sm:p-5">
        <div className="flex items-center gap-3">
          <CheckCircle2 className="h-6 w-6 shrink-0 text-[#DBE2EF]" />
          <div>
            <h1 className="text-base font-extrabold sm:text-lg">
              Order {order.orderId} — Ready for Download
            </h1>
            <p className="text-xs text-[#F9F7F7]/80 sm:text-sm">
              Purchased for <strong>{order.email}</strong> •{" "}
              {formatINR(order.totalAmount)} •{" "}
              {new Date(order.createdAt).toLocaleDateString("en-IN")}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 space-y-3.5 sm:mt-6 sm:space-y-4">
        {order.items.map((item) => (
          <div
            key={item.productId}
            className="rounded-2xl border border-[#DBE2EF] bg-white p-3.5 shadow-xs sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#112D4E] sm:text-base">
                {item.title}
              </h2>
              <span className="text-sm font-semibold text-[#112D4E]">
                {formatINR(item.finalPrice)}
              </span>
            </div>

            <div className="mt-3.5 flex flex-wrap gap-2 sm:mt-4 sm:gap-2.5">
              {item.files.map((file) => (
                <button
                  key={file._id}
                  type="button"
                  disabled={downloadingKey === file._id}
                  onClick={() => handleDownload(item.productId, file._id)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#3F72AF] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#112D4E] disabled:opacity-60 sm:px-4"
                >
                  {downloadingKey === file._id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                  <span>{file.fileName}</span>
                  <span className="opacity-80">({formatBytes(file.size)})</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function GuestOrderPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-72 items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-[#3F72AF]" />
        </div>
      }
    >
      <GuestOrderContent />
    </Suspense>
  );
}
