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
      <div className="mx-auto max-w-xl px-4 py-14 text-center sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
          <Package className="mx-auto h-12 w-12 text-blue-600" />
          <h1 className="mt-3 text-xl font-bold text-slate-900">
            Sign in to view My Purchases
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Log in with Google to view your purchase history, or use your
            checkout email to resend guest download links.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/login?next=/purchases"
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Sign in with Google
            </Link>
            <Link
              href="/orders/resend"
              className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Resend Guest Link
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            My Purchases
          </h1>
          <p className="text-sm text-slate-500">
            Includes orders placed with {user.email} (including prior guest
            orders).
          </p>
        </div>
        <Link
          href="/cart"
          className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Back to Cart
        </Link>
      </div>

      {successOrderId && (
        <div className="mt-6 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
          <p className="text-sm font-medium">
            Payment confirmed for order <strong>{successOrderId}</strong>! Your
            files are ready to download below.
          </p>
        </div>
      )}

      {loading ? (
        <div className="flex min-h-60 items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
        </div>
      ) : orders.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <Package className="mx-auto h-12 w-12 text-slate-300" />
          <h2 className="mt-3 text-lg font-bold text-slate-900">
            No purchases yet
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Once you complete a purchase, your downloadable files will appear
            here.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Explore Catalog
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-5">
          {orders.map((order) => (
            <div
              key={order._id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <div className="text-sm font-bold text-slate-900">
                    Order {order.orderId}
                  </div>
                  <div className="text-xs text-slate-500">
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
                  <span className="text-base font-extrabold text-slate-900">
                    {formatINR(order.totalAmount)}
                  </span>
                </div>
              </div>

              <div className="mt-4 space-y-4">
                {order.items.map((item) => (
                  <div
                    key={item.productId}
                    className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Link
                        href={`/p/${item.slug}`}
                        className="font-semibold text-slate-900 hover:text-blue-600"
                      >
                        {item.title}
                      </Link>
                      <span className="text-sm font-semibold text-slate-700">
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
                                className="inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-700 shadow-2xs transition hover:bg-blue-50 disabled:opacity-60"
                              >
                                {downloadingKey === key ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Download className="h-3.5 w-3.5" />
                                )}
                                <span className="max-w-52 truncate">
                                  {file.fileName}
                                </span>
                                <span className="text-slate-400">
                                  ({formatBytes(file.size)})
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-slate-500">
                          <FileText className="h-3.5 w-3.5" />
                          No active files attached to this product.
                        </p>
                      )
                    ) : (
                      <p className="mt-2 text-xs text-slate-500">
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
          <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
        </div>
      }
    >
      <PurchasesContent />
    </Suspense>
  );
}
