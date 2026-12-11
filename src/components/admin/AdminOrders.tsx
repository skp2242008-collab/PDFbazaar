"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Loader2, RefreshCw, Search } from "lucide-react";
import { formatINR } from "@/lib/utils";

interface AdminOrderRow {
  _id: string;
  orderId: string;
  email: string;
  items: Array<{ title: string; finalPrice: number }>;
  totalAmount: number;
  gateway: string;
  status: string;
  transactionId: string;
  createdAt: string;
}

export function AdminOrders({ refreshKey = 0 }: { refreshKey?: number }) {
  const [orders, setOrders] = useState<AdminOrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [status, setStatus] = useState("all");
  const [gateway, setGateway] = useState("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), 300);
    return () => clearTimeout(t);
  }, [q]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "15",
        status,
        gateway,
      });
      if (debouncedQ.trim()) params.set("q", debouncedQ.trim());

      const res = await fetch(`/api/admin/orders?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as {
          orders: AdminOrderRow[];
          pagination: { totalPages: number };
        };
        setOrders(data.orders);
        setTotalPages(data.pagination.totalPages);
      } else {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setError(err.error || "Failed to load orders");
      }
    } finally {
      setLoading(false);
    }
  }, [page, debouncedQ, status, gateway]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  async function reverify(orderId: string) {
    setVerifyingId(orderId);
    setError(null);
    try {
      const res = await fetch("/api/admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setError(err.error || "Gateway verification failed");
      }
      await load();
    } finally {
      setVerifyingId(null);
    }
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
        <div className="relative col-span-2 sm:col-span-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setPage(1);
              setQ(e.target.value);
            }}
            placeholder="Order ID or email..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm sm:w-52"
          />
        </div>

        <select
          value={status}
          onChange={(e) => {
            setPage(1);
            setStatus(e.target.value);
          }}
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm sm:w-auto"
        >
          <option value="all">All Statuses</option>
          <option value="successful">Successful</option>
          <option value="pending">Pending</option>
          <option value="failed">Failed</option>
          <option value="refunded">Refunded</option>
        </select>

        <select
          value={gateway}
          onChange={(e) => {
            setPage(1);
            setGateway(e.target.value);
          }}
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm sm:w-auto"
        >
          <option value="all">All Gateways</option>
          <option value="CASHFREE">Cashfree</option>
          <option value="RAZORPAY">Razorpay</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#DBE2EF] bg-white shadow-xs">
        {loading ? (
          <div className="flex h-44 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#3F72AF]" />
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#DBE2EF] bg-[#F9F7F7] text-[#112D4E]/75">
                <th className="px-4 py-3 font-semibold">Order ID</th>
                <th className="px-4 py-3 font-semibold">Customer</th>
                <th className="px-4 py-3 font-semibold">Products</th>
                <th className="px-4 py-3 font-semibold">Total</th>
                <th className="px-4 py-3 font-semibold">Gateway / Ref</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 font-semibold text-right">Verify</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DBE2EF]/60">
              {orders.map((o) => (
                <tr key={o._id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                    {o.orderId}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{o.email}</td>
                  <td className="px-4 py-3 text-slate-700 max-w-52 truncate">
                    {o.items.map((i) => i.title).join(", ")}
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {formatINR(o.totalAmount)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-700">
                      {o.gateway}
                    </div>
                    <div className="font-mono text-[11px] text-slate-400">
                      {o.transactionId || "-"}
                    </div>
                  </td>
                  <td className="px-4 py-3 capitalize font-semibold">
                    {o.status}
                  </td>
                  <td className="px-4 py-3 text-slate-500">
                    {new Date(o.createdAt).toLocaleDateString("en-IN")}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {o.status === "pending" && (
                      <button
                        type="button"
                        disabled={verifyingId === o.orderId}
                        onClick={() => reverify(o.orderId)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#DBE2EF] px-2.5 py-1 text-xs font-medium text-[#3F72AF] hover:bg-[#DBE2EF]/50 disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`h-3 w-3 ${
                            verifyingId === o.orderId ? "animate-spin" : ""
                          }`}
                        />
                        Check Gateway
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {orders.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    No orders found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex justify-end gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium disabled:opacity-50"
          >
            Prev
          </button>
          <span className="self-center text-xs text-slate-600">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium disabled:opacity-50"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
