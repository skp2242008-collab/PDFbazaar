"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Loader2, Search } from "lucide-react";
import { formatINR } from "@/lib/utils";

interface AdminUserRow {
  _id: string;
  name: string;
  email: string;
  createdAt: string;
  purchaseCount: number;
  totalSpent: number;
}

export function AdminUsers({ refreshKey = 0 }: { refreshKey?: number }) {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), 300);
    return () => clearTimeout(t);
  }, [q]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "15",
        filter,
      });
      if (debouncedQ.trim()) params.set("q", debouncedQ.trim());

      const res = await fetch(`/api/admin/users?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as {
          users: AdminUserRow[];
          pagination: { totalPages: number };
        };
        setUsers(data.users);
        setTotalPages(data.pagination.totalPages);
      }
    } finally {
      setLoading(false);
    }
  }, [page, debouncedQ, filter]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="relative w-full sm:w-auto">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setPage(1);
              setQ(e.target.value);
            }}
            placeholder="Search name or email..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm sm:w-56"
          />
        </div>
        <select
          value={filter}
          onChange={(e) => {
            setPage(1);
            setFilter(e.target.value);
          }}
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm sm:w-auto"
        >
          <option value="all">All Registered Users</option>
          <option value="buyers">Buyers Only</option>
          <option value="non_buyers">No Purchases Yet</option>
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
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Email</th>
                <th className="px-4 py-3 font-semibold">Registered</th>
                <th className="px-4 py-3 font-semibold">Purchases</th>
                <th className="px-4 py-3 font-semibold">Total Spent</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DBE2EF]/60">
              {users.map((u) => (
                <tr key={u._id} className="hover:bg-[#F9F7F7]/80">
                  <td className="px-4 py-3 font-semibold text-[#112D4E]">
                    {u.name}
                  </td>
                  <td className="px-4 py-3 text-[#112D4E]/75">{u.email}</td>
                  <td className="px-4 py-3 text-[#112D4E]/60">
                    {new Date(u.createdAt).toLocaleDateString("en-IN")}
                  </td>
                  <td className="px-4 py-3 text-[#112D4E]">{u.purchaseCount}</td>
                  <td className="px-4 py-3 font-semibold text-[#112D4E]">
                    {formatINR(u.totalSpent)}
                  </td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[#112D4E]/50">
                    No users found.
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
