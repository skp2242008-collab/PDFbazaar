"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Edit2, Loader2, Plus, Search, Trash2 } from "lucide-react";
import { formatINR } from "@/lib/utils";
import { AdminProductForm } from "@/components/admin/AdminProductForm";

interface AdminProductRow {
  _id: string;
  title: string;
  slug: string;
  price: number;
  discountPercent: number;
  viewCount: number;
  isActive: boolean;
  fileCount: number;
  categoryId: { _id: string; name: string } | null;
  typeId: { _id: string; name: string } | null;
}

interface FilterCategory {
  _id: string;
  name: string;
  types: Array<{ _id: string; name: string }>;
}

export function AdminProducts({ refreshKey = 0 }: { refreshKey?: number }) {
  const [products, setProducts] = useState<AdminProductRow[]>([]);
  const [categories, setCategories] = useState<FilterCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null | undefined>(
    undefined
  );

  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [typeId, setTypeId] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQ(q), 300);
    return () => clearTimeout(timer);
  }, [q]);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "15",
        status,
      });
      if (debouncedQ.trim()) params.set("q", debouncedQ.trim());
      if (categoryId) params.set("categoryId", categoryId);
      if (typeId) params.set("typeId", typeId);

      const res = await fetch(`/api/admin/products?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as {
          products: AdminProductRow[];
          pagination: { totalPages: number };
        };
        setProducts(data.products);
        setTotalPages(data.pagination.totalPages);
      } else {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setError(err.error || "Failed to load products");
      }
    } finally {
      setLoading(false);
    }
  }, [page, debouncedQ, categoryId, typeId, status]);

  useEffect(() => {
    fetch("/api/admin/categories", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { categories: [] }))
      .then((d: { categories?: FilterCategory[] }) =>
        setCategories(d.categories || [])
      );
  }, [refreshKey]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts, refreshKey]);

  async function handleDelete(row: AdminProductRow) {
    if (!window.confirm(`Delete "${row.title}"?`)) return;
    setError(null);
    const res = await fetch(`/api/admin/products/${row._id}`, {
      method: "DELETE",
    });
    const data = (await res.json().catch(() => ({}))) as {
      requiresForce?: boolean;
      error?: string;
    };
    if (res.status === 409 && data.requiresForce) {
      if (
        window.confirm(
          `${data.error}\n\nClick OK to force-delete anyway, or Cancel to keep it.`
        )
      ) {
        const forceRes = await fetch(`/api/admin/products/${row._id}?force=true`, {
          method: "DELETE",
        });
        if (!forceRes.ok) {
          const forceErr = (await forceRes.json().catch(() => ({}))) as {
            error?: string;
          };
          setError(forceErr.error || "Force delete failed");
        }
      }
    } else if (!res.ok) {
      setError(data.error || "Delete failed");
    }
    await loadProducts();
  }

  if (editingId !== undefined) {
    return (
      <AdminProductForm
        productId={editingId}
        onCancel={() => setEditingId(undefined)}
        onSaved={() => {
          setEditingId(undefined);
          loadProducts();
        }}
      />
    );
  }

  const typesForCategory =
    categories.find((c) => c._id === categoryId)?.types || [];

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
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
              placeholder="Search title..."
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm sm:w-48"
            />
          </div>

          <select
            value={categoryId}
            onChange={(e) => {
              setPage(1);
              setCategoryId(e.target.value);
              setTypeId("");
            }}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm sm:w-auto"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={typeId}
            onChange={(e) => {
              setPage(1);
              setTypeId(e.target.value);
            }}
            disabled={!categoryId}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm disabled:opacity-50 sm:w-auto"
          >
            <option value="">All Types</option>
            {typesForCategory.map((t) => (
              <option key={t._id} value={t._id}>
                {t.name}
              </option>
            ))}
          </select>

          <select
            value={status}
            onChange={(e) => {
              setPage(1);
              setStatus(e.target.value);
            }}
            className="col-span-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm sm:col-span-1 sm:w-auto"
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => setEditingId(null)}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#3F72AF] px-4 py-2 text-sm font-semibold text-white hover:bg-[#112D4E]"
        >
          <Plus className="h-4 w-4" />
          Add Product
        </button>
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
                <th className="px-4 py-3 font-semibold">Title</th>
                <th className="px-4 py-3 font-semibold">Category / Type</th>
                <th className="px-4 py-3 font-semibold">Price</th>
                <th className="px-4 py-3 font-semibold">Files</th>
                <th className="px-4 py-3 font-semibold">Views</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {products.map((p) => (
                <tr key={p._id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {p.title}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {p.categoryId?.name || "-"} / {p.typeId?.name || "-"}
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {formatINR(p.price)}
                    {p.discountPercent > 0 && (
                      <span className="ml-1 text-emerald-600">
                        (-{p.discountPercent}%)
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">{p.fileCount}</td>
                  <td className="px-4 py-3">{p.viewCount}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 font-semibold ${
                        p.isActive
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {p.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(p._id)}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                        aria-label={`Edit ${p.title}`}
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(p)}
                        className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                        aria-label={`Delete ${p.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {products.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    No products match these filters.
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
