"use client";

import React from "react";
import { formatINR } from "@/lib/utils";

export interface DailyChartPoint {
  date: string;
  revenue: number;
  orders: number;
  paidOrders: number;
}

export default function AdminCharts({ data }: { data: DailyChartPoint[] }) {
  const maxRevenue = Math.max(100, ...data.map((d) => d.revenue));
  const maxOrders = Math.max(1, ...data.map((d) => d.orders));

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h3 className="text-sm font-bold text-slate-900">
          Revenue (Last 14 Days)
        </h3>
        <div className="mt-4 flex h-44 items-end gap-1.5">
          {data.map((point) => {
            const heightPct = Math.max(
              4,
              Math.round((point.revenue / maxRevenue) * 100)
            );
            return (
              <div
                key={point.date}
                className="group relative flex flex-1 flex-col items-center justify-end h-full"
              >
                <div
                  title={`${point.date}: ${formatINR(point.revenue)}`}
                  style={{ height: `${heightPct}%` }}
                  className="w-full rounded-t-md bg-blue-600/85 transition-colors group-hover:bg-blue-700"
                />
                <span className="mt-1.5 text-[10px] text-slate-400">
                  {point.date.slice(8)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h3 className="text-sm font-bold text-slate-900">
          Orders vs Paid Orders (Last 14 Days)
        </h3>
        <div className="mt-4 flex h-44 items-end gap-1.5">
          {data.map((point) => {
            const totalPct = Math.max(
              4,
              Math.round((point.orders / maxOrders) * 100)
            );
            const paidPct = Math.max(
              point.paidOrders > 0 ? 4 : 0,
              Math.round((point.paidOrders / maxOrders) * 100)
            );
            return (
              <div
                key={point.date}
                className="flex flex-1 flex-col items-center justify-end h-full"
                title={`${point.date}: ${point.orders} total, ${point.paidOrders} paid`}
              >
                <div className="flex w-full items-end justify-center gap-0.5 h-full">
                  <div
                    style={{ height: `${totalPct}%` }}
                    className="w-1/2 rounded-t bg-slate-300"
                  />
                  <div
                    style={{ height: `${paidPct}%` }}
                    className="w-1/2 rounded-t bg-emerald-500"
                  />
                </div>
                <span className="mt-1.5 text-[10px] text-slate-400">
                  {point.date.slice(8)}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
