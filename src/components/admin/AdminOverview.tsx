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
        <Loader2 className="h-7 w-7 animate-spin text-[#3F72AF]" />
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
      tone: "bg-[#DBE2EF] text-[#3F72AF]",
    },
    {
      label: "Total Products",
      value: String(data.stats.totalProducts),
      icon: Package,
      tone: "bg-[#DBE2EF] text-[#3F72AF]",
    },
    {
      label: "Registered Users",
      value: String(data.stats.registeredUsers),
      icon: Users,
      tone: "bg-[#DBE2EF] text-[#112D4E]",
    },
    {
      label: "Total Orders",
      value: String(data.stats.totalOrders),
      icon: ShoppingBag,
      tone: "bg-[#F9F7F7] text-[#112D4E]",
    },
    {
      label: "Successful Payments",
      value: String(data.stats.successfulPayments),
      icon: CheckCircle2,
      tone: "bg-[#DBE2EF] text-[#3F72AF]",
    },
    {
      label: "Pending / Failed",
      value: String(data.stats.pendingOrFailedPayments),
      icon: Clock,
      tone: "bg-amber-50 text-amber-600",
    },
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="flex items-center justify-between rounded-2xl border border-[#DBE2EF] bg-white p-4 shadow-xs sm:p-5"
          >
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#112D4E]/70">
                {card.label}
              </p>
              <p className="mt-1.5 text-xl font-extrabold text-[#112D4E] sm:text-2xl">
                {card.value}
              </p>
            </div>
            <span
              className={`flex h-10 w-10 items-center justify-center rounded-xl sm:h-11 sm:w-11 ${card.tone}`}
            >
              <Icon className="h-5 w-5" />
            </span>
          </div>
        );
      })}
    </div>
  );
}
