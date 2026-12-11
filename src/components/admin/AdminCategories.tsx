"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Edit2, Loader2, Plus, Trash2 } from "lucide-react";

interface AdminType {
  _id: string;
  name: string;
  slug: string;
  categoryId: string;
  order: number;
  isActive: boolean;
  productCount: number;
}

interface AdminCategory {
  _id: string;
  name: string;
  slug: string;
  icon: string;
  description: string;
  order: number;
  isActive: boolean;
  productCount: number;
  types: AdminType[];
}

export function AdminCategories({ refreshKey = 0 }: { refreshKey?: number }) {
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingCat, setSavingCat] = useState(false);
  const [savingType, setSavingType] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Category Form
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catName, setCatName] = useState("");
  const [catOrder, setCatOrder] = useState("0");

  // Type Form
  const [editingTypeId, setEditingTypeId] = useState<string | null>(null);
  const [typeName, setTypeName] = useState("");
  const [typeCategoryId, setTypeCategoryId] = useState("");
  const [typeOrder, setTypeOrder] = useState("0");

  // Safe Reassign Dialog
  const [reassignPrompt, setReassignPrompt] = useState<{
    kind: "category" | "type";
    id: string;
    name: string;
    productCount: number;
  } | null>(null);
  const [reassignTargetTypeId, setReassignTargetTypeId] = useState("");

  const loadCategories = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/categories", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { categories: AdminCategory[] };
        setCategories(data.categories);
        setTypeCategoryId((prev) => prev || data.categories[0]?._id || "");
      } else {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setError(err.error || "Failed to load categories");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories, refreshKey]);

  async function saveCategory(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSavingCat(true);
    try {
      const payload = {
        name: catName,
        order: Number(catOrder) || 0,
        isActive: true,
      };

      const res = await fetch(
        editingCatId
          ? `/api/admin/categories/${editingCatId}`
          : "/api/admin/categories",
        {
          method: editingCatId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Failed to save category");
        return;
      }

      setNotice(editingCatId ? "Category updated." : "Category created.");
      setEditingCatId(null);
      setCatName("");
      setCatOrder("0");
      await loadCategories();
    } finally {
      setSavingCat(false);
    }
  }

  async function saveType(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSavingType(true);
    try {
      const payload = {
        name: typeName,
        categoryId: typeCategoryId,
        order: Number(typeOrder) || 0,
        isActive: true,
      };

      const res = await fetch(
        editingTypeId ? `/api/admin/types/${editingTypeId}` : "/api/admin/types",
        {
          method: editingTypeId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Failed to save type");
        return;
      }

      setNotice(editingTypeId ? "Type updated." : "Type added.");
      setEditingTypeId(null);
      setTypeName("");
      setTypeOrder("0");
      await loadCategories();
    } finally {
      setSavingType(false);
    }
  }

  async function deleteCategory(cat: AdminCategory, reassignToTypeId?: string) {
    setError(null);
    const res = await fetch(`/api/admin/categories/${cat._id}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: reassignToTypeId ? JSON.stringify({ reassignToTypeId }) : undefined,
    });
    const data = (await res.json()) as {
      error?: string;
      requiresReassign?: boolean;
      productCount?: number;
    };
    if (res.status === 409 && data.requiresReassign) {
      setReassignPrompt({
        kind: "category",
        id: cat._id,
        name: cat.name,
        productCount: data.productCount || cat.productCount,
      });
      setReassignTargetTypeId("");
      return;
    }
    if (!res.ok) {
      setError(data.error || "Could not delete category");
      return;
    }
    setReassignPrompt(null);
    await loadCategories();
  }

  async function deleteType(typ: AdminType, reassignToId?: string) {
    setError(null);
    const res = await fetch(`/api/admin/types/${typ._id}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: reassignToId ? JSON.stringify({ reassignToId }) : undefined,
    });
    const data = (await res.json()) as {
      error?: string;
      requiresReassign?: boolean;
      productCount?: number;
    };
    if (res.status === 409 && data.requiresReassign) {
      setReassignPrompt({
        kind: "type",
        id: typ._id,
        name: typ.name,
        productCount: data.productCount || typ.productCount,
      });
      setReassignTargetTypeId("");
      return;
    }
    if (!res.ok) {
      setError(data.error || "Could not delete type");
      return;
    }
    setReassignPrompt(null);
    await loadCategories();
  }

  const allReassignableTypes = categories.flatMap((c) =>
    c.types
      .filter((t) =>
        reassignPrompt?.kind === "category"
          ? c._id !== reassignPrompt.id
          : t._id !== reassignPrompt?.id
      )
      .map((t) => ({
        _id: t._id,
        label: `${c.name} → ${t.name}`,
      }))
  );

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-[#3F72AF]/25 bg-[#DBE2EF]/50 px-4 py-3 text-sm text-[#112D4E]">
          {notice}
        </div>
      )}

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
        {/* Category Form */}
        <form
          onSubmit={saveCategory}
          className="space-y-3 rounded-2xl border border-[#DBE2EF] bg-white p-3.5 shadow-xs sm:p-5"
        >
          <h3 className="text-base font-bold text-[#112D4E]">
            {editingCatId ? "Edit Main Category" : "Add Main Category"}
          </h3>
          <div className="grid gap-2.5 sm:grid-cols-3 sm:gap-3">
            <input
              type="text"
              required
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Category Name (e.g. NOTES)"
              className="rounded-xl border border-[#DBE2EF] px-3 py-2 text-sm text-[#112D4E] outline-none focus:border-[#3F72AF] sm:col-span-2"
            />
            <input
              type="number"
              min={0}
              value={catOrder}
              onChange={(e) => setCatOrder(e.target.value)}
              placeholder="Order"
              className="rounded-xl border border-[#DBE2EF] px-3 py-2 text-sm text-[#112D4E] outline-none focus:border-[#3F72AF]"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={savingCat}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3F72AF] px-4 py-2 text-sm font-semibold text-white hover:bg-[#112D4E] disabled:opacity-60"
            >
              {savingCat ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              {editingCatId ? "Update Category" : "Create Category"}
            </button>
            {editingCatId && (
              <button
                type="button"
                onClick={() => {
                  setEditingCatId(null);
                  setCatName("");
                  setCatOrder("0");
                }}
                className="rounded-xl border border-[#DBE2EF] px-3 py-2 text-sm text-[#112D4E] hover:bg-[#F9F7F7]"
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        {/* Type Form */}
        <form
          onSubmit={saveType}
          className="space-y-3 rounded-2xl border border-[#DBE2EF] bg-white p-3.5 shadow-xs sm:p-5"
        >
          <h3 className="text-base font-bold text-[#112D4E]">
            {editingTypeId ? "Edit Type" : "Add Type to Category"}
          </h3>
          <div className="grid gap-2.5 sm:grid-cols-2 sm:gap-3">
            <select
              required
              value={typeCategoryId}
              onChange={(e) => setTypeCategoryId(e.target.value)}
              className="rounded-xl border border-[#DBE2EF] px-3 py-2 text-sm text-[#112D4E] outline-none focus:border-[#3F72AF]"
            >
              {categories.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={typeName}
              onChange={(e) => setTypeName(e.target.value)}
              placeholder="Type Name (e.g. School Mathematics)"
              className="rounded-xl border border-[#DBE2EF] px-3 py-2 text-sm text-[#112D4E] outline-none focus:border-[#3F72AF]"
            />
          </div>
          <div className="flex items-center gap-2.5 sm:gap-3">
            <input
              type="number"
              min={0}
              value={typeOrder}
              onChange={(e) => setTypeOrder(e.target.value)}
              placeholder="Order"
              className="w-24 rounded-xl border border-[#DBE2EF] px-3 py-2 text-sm text-[#112D4E] outline-none focus:border-[#3F72AF] sm:w-28"
            />
            <button
              type="submit"
              disabled={savingType || !typeCategoryId}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#112D4E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#3F72AF] disabled:opacity-60"
            >
              {savingType ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              {editingTypeId ? "Update Type" : "Add Type"}
            </button>
            {editingTypeId && (
              <button
                type="button"
                onClick={() => {
                  setEditingTypeId(null);
                  setTypeName("");
                }}
                className="rounded-xl border border-[#DBE2EF] px-3 py-2 text-sm text-[#112D4E] hover:bg-[#F9F7F7]"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Category & Type List */}
      {loading ? (
        <div className="flex h-40 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#3F72AF]" />
        </div>
      ) : (
        <div className="space-y-3 sm:space-y-4">
          {categories.map((cat) => (
            <div
              key={cat._id}
              className="rounded-2xl border border-[#DBE2EF] bg-white p-3.5 shadow-xs sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DBE2EF]/70 pb-3">
                <div className="flex items-center gap-2">
                  <h4 className="text-base font-extrabold text-[#112D4E]">
                    {cat.name}
                  </h4>
                  <span className="rounded bg-[#F9F7F7] px-2 py-0.5 text-xs text-[#112D4E]/70">
                    /{cat.slug}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCatId(cat._id);
                      setCatName(cat.name);
                      setCatOrder(String(cat.order));
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#DBE2EF] px-2.5 py-1.5 text-xs font-medium text-[#112D4E] hover:bg-[#F9F7F7]"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteCategory(cat)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {cat.types.map((t) => (
                  <div
                    key={t._id}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#DBE2EF] bg-[#F9F7F7] px-3 py-1.5 text-xs"
                  >
                    <span className="font-semibold text-[#112D4E]">
                      {t.name}
                    </span>
                    <button
                      type="button"
                      aria-label={`Edit ${t.name}`}
                      onClick={() => {
                        setEditingTypeId(t._id);
                        setTypeName(t.name);
                        setTypeCategoryId(cat._id);
                        setTypeOrder(String(t.order));
                      }}
                      className="text-[#112D4E]/60 hover:text-[#3F72AF]"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${t.name}`}
                      onClick={() => deleteType(t)}
                      className="text-slate-500 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
                {cat.types.length === 0 && (
                  <span className="text-xs text-slate-400">
                    No types yet in this category.
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Safe Reassign Modal */}
      {reassignPrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">
              Reassign Products Before Deletion
            </h3>
            <p className="mt-1.5 text-sm text-slate-600">
              <strong>{reassignPrompt.name}</strong> is currently used by{" "}
              <strong>{reassignPrompt.productCount}</strong> product(s). Select
              a destination type to safely reassign those products before
              deleting:
            </p>

            <select
              value={reassignTargetTypeId}
              onChange={(e) => setReassignTargetTypeId(e.target.value)}
              className="mt-4 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">-- Choose destination type --</option>
              {allReassignableTypes.map((opt) => (
                <option key={opt._id} value={opt._id}>
                  {opt.label}
                </option>
              ))}
            </select>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReassignPrompt(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!reassignTargetTypeId}
                onClick={() => {
                  if (reassignPrompt.kind === "category") {
                    const cat = categories.find(
                      (c) => c._id === reassignPrompt.id
                    );
                    if (cat) deleteCategory(cat, reassignTargetTypeId);
                  } else {
                    const typ = categories
                      .flatMap((c) => c.types)
                      .find((t) => t._id === reassignPrompt.id);
                    if (typ) deleteType(typ, reassignTargetTypeId);
                  }
                }}
                className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                Reassign &amp; Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
