"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  IndianRupee,
  Loader2,
  Package,
  ShoppingBag,
  Users,
} from "lucide-react";
import { formatINR } from "@/lib/utils";

interface OverviewPayload {
  stats: {
    totalProducts: number;
    registeredUsers: number;
    totalOrders: number;
    successfulPayments: number;
    pendingOrFailedPayments: number;
    unreadEnquiries: number;
    totalRevenue: number;
  };
}

export function AdminOverview({ refreshKey = 0 }: { refreshKey?: number }) {
  const [data, setData] = useState<OverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch("/api/admin/overview", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: OverviewPayload | null) => setData(payload))
      .finally(() => setLoading(false));
  }, [refreshKey]);

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        Failed to load dashboard overview.
      </div>
    );
  }

  const cards = [
    {
      label: "Total Revenue",
      value: formatINR(data.stats.totalRevenue),
      icon: IndianRupee,
      tone: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Total Products",
      value: String(data.stats.totalProducts),
      icon: Package,
      tone: "bg-blue-50 text-blue-600",
    },
    {
      label: "Registered Users",
      value: String(data.stats.registeredUsers),
      icon: Users,
      tone: "bg-indigo-50 text-indigo-600",
    },
    {
      label: "Total Orders",
      value: String(data.stats.totalOrders),
      icon: ShoppingBag,
      tone: "bg-slate-100 text-slate-700",
    },
    {
      label: "Successful Payments",
      value: String(data.stats.successfulPayments),
      icon: CheckCircle2,
      tone: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Pending / Failed",
      value: String(data.stats.pendingOrFailedPayments),
      icon: Clock,
      tone: "bg-amber-50 text-amber-600",
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {card.label}
              </p>
              <p className="mt-1.5 text-2xl font-extrabold text-slate-900">
                {card.value}
              </p>
            </div>
            <span
              className={`flex h-11 w-11 items-center justify-center rounded-xl ${card.tone}`}
            >
              <Icon className="h-5 w-5" />
            </span>
          </div>
        );
      })}
    </div>
  );
}
