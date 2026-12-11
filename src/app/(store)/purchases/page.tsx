"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  Package,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { formatBytes, formatINR } from "@/lib/utils";

interface PurchaseOrder {
  _id: string;
  orderId: string;
  email: string;
  totalAmount: number;
  status: "pending" | "successful" | "failed" | "refunded";
  gateway: string;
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

const STATUS_BADGE: Record<string, string> = {
  successful: "bg-emerald-50 text-emerald-700 border-emerald-200",
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  failed: "bg-red-50 text-red-700 border-red-200",
  refunded: "bg-slate-100 text-slate-700 border-slate-200",
};

function PurchasesContent() {
  const { user, showToast } = useApp();
  const searchParams = useSearchParams();
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);

  const successOrderId = searchParams.get("orderId");

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    fetch("/api/purchases", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { orders: [] }))
      .then((data: { orders?: PurchaseOrder[] }) => {
        setOrders(data.orders || []);
      })
      .finally(() => setLoading(false));
  }, [user]);

  async function handleDownload(
    orderId: string,
    productId: string,
    fileId: string
  ) {
    const key = `${orderId}:${fileId}`;
    setDownloadingKey(key);
    try {
      const res = await fetch("/api/downloads/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, productId, fileId }),
      });
      const data = (await res.json()) as {
        downloadUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.downloadUrl) {
        throw new Error(data.error || "Download unavailable");
      }
      window.location.href = data.downloadUrl;
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Download failed");
    } finally {
      setDownloadingKey(null);
    }
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-2.5 py-6 text-center sm:px-6 sm:py-14">
        <div className="rounded-2xl border border-[#DBE2EF] bg-white p-5 shadow-xs sm:p-8">
          <Package className="mx-auto h-11 w-11 text-[#3F72AF] sm:h-12 sm:w-12" />
          <h1 className="mt-3 text-lg font-bold text-[#112D4E] sm:text-xl">
            Sign in to view My Purchases
          </h1>
          <p className="mt-1.5 text-sm text-[#112D4E]/75">
            Log in with Google to view your purchase history, or use your
            checkout email to resend guest download links.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5 sm:mt-6 sm:gap-3">
            <Link
              href="/login?next=/purchases"
              className="rounded-xl bg-[#3F72AF] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#112D4E]"
            >
              Sign in with Google
            </Link>
            <Link
              href="/orders/resend"
              className="rounded-xl border border-[#DBE2EF] bg-white px-5 py-2.5 text-sm font-semibold text-[#112D4E] hover:bg-[#F9F7F7]"
            >
              Resend Guest Link
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-2.5 py-4 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DBE2EF] pb-3.5 sm:pb-4">
        <div>
          <h1 className="text-xl font-extrabold text-[#112D4E] sm:text-2xl">
            My Purchases
          </h1>
          <p className="text-xs text-[#112D4E]/75 sm:text-sm">
            Includes orders placed with {user.email} (including prior guest
            orders).
          </p>
        </div>
        <Link
          href="/cart"
          className="rounded-xl border border-[#DBE2EF] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#112D4E] hover:bg-[#F9F7F7] sm:px-4 sm:py-2 sm:text-sm"
        >
          Back to Cart
        </Link>
      </div>

      {successOrderId && (
        <div className="mt-4 flex items-center gap-3 rounded-2xl border border-[#3F72AF]/25 bg-[#DBE2EF]/50 p-3.5 text-[#112D4E] sm:mt-6 sm:p-4">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-[#3F72AF]" />
          <p className="text-xs font-medium sm:text-sm">
            Payment confirmed for order <strong>{successOrderId}</strong>! Your
            files are ready to download below.
          </p>
        </div>
      )}

      {loading ? (
        <div className="flex min-h-60 items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-[#3F72AF]" />
        </div>
      ) : orders.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-[#DBE2EF] bg-white px-4 py-12 text-center sm:mt-8 sm:px-6 sm:py-16">
          <Package className="mx-auto h-12 w-12 text-[#3F72AF]/60" />
          <h2 className="mt-3 text-lg font-bold text-[#112D4E]">
            No purchases yet
          </h2>
          <p className="mt-1 text-sm text-[#112D4E]/75">
            Once you complete a purchase, your downloadable files will appear
            here.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex rounded-xl bg-[#3F72AF] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#112D4E]"
          >
            Explore Catalog
          </Link>
        </div>
      ) : (
        <div className="mt-4 space-y-3.5 sm:mt-6 sm:space-y-5">
          {orders.map((order) => (
            <div
              key={order._id}
              className="rounded-2xl border border-[#DBE2EF] bg-white p-3.5 shadow-xs sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#DBE2EF]/70 pb-3">
                <div>
                  <div className="text-sm font-bold text-[#112D4E]">
                    Order {order.orderId}
                  </div>
                  <div className="text-xs text-[#112D4E]/70">
                    {new Date(order.createdAt).toLocaleString("en-IN")} •{" "}
                    {order.gateway}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${
                      STATUS_BADGE[order.status] || STATUS_BADGE.pending
                    }`}
                  >
                    {order.status}
                  </span>
                  <span className="text-base font-extrabold text-[#112D4E]">
                    {formatINR(order.totalAmount)}
                  </span>
                </div>
              </div>

              <div className="mt-3.5 space-y-3 sm:mt-4 sm:space-y-4">
                {order.items.map((item) => (
                  <div
                    key={item.productId}
                    className="rounded-xl border border-[#DBE2EF] bg-[#F9F7F7] p-3 sm:p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Link
                        href={`/p/${item.slug}`}
                        className="font-semibold text-[#112D4E] hover:text-[#3F72AF]"
                      >
                        {item.title}
                      </Link>
                      <span className="text-sm font-semibold text-[#112D4E]">
                        {formatINR(item.finalPrice)}
                      </span>
                    </div>

                    {order.status === "successful" ? (
                      item.files.length > 0 ? (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {item.files.map((file) => {
                            const key = `${order.orderId}:${file._id}`;
                            return (
                              <button
                                key={file._id}
                                type="button"
                                disabled={downloadingKey === key}
                                onClick={() =>
                                  handleDownload(
                                    order.orderId,
                                    item.productId,
                                    file._id
                                  )
                                }
                                className="inline-flex items-center gap-2 rounded-lg border border-[#3F72AF]/35 bg-white px-3 py-1.5 text-xs font-semibold text-[#3F72AF] shadow-2xs transition hover:bg-[#3F72AF] hover:text-white disabled:opacity-60"
                              >
                                {downloadingKey === key ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Download className="h-3.5 w-3.5" />
                                )}
                                <span className="max-w-44 truncate sm:max-w-52">
                                  {file.fileName}
                                </span>
                                <span className="opacity-70">
                                  ({formatBytes(file.size)})
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-[#112D4E]/75">
                          <FileText className="h-3.5 w-3.5" />
                          No active files attached to this product.
                        </p>
                      )
                    ) : (
                      <p className="mt-2 text-xs text-[#112D4E]/75">
                        Downloads are available only for paid orders.
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function PurchasesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-60 items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-[#3F72AF]" />
        </div>
      }
    >
      <PurchasesContent />
    </Suspense>
  );
}
