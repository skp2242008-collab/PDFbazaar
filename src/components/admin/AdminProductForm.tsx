"use client";

import React, { useEffect, useState } from "react";
import { FileText, ImagePlus, Loader2, Trash2, Upload } from "lucide-react";
import { formatBytes } from "@/lib/utils";

interface CategoryOption {
  _id: string;
  name: string;
  types: Array<{ _id: string; name: string }>;
}

interface PreviewImage {
  publicId: string;
  url: string;
  alt: string;
}

interface AttachedFile {
  _id?: string;
  fileName: string;
  mimeType: string;
  size: number;
  storageProvider: string;
  storageKey: string;
  resourceType: "image" | "raw";
  deliveryType: "upload" | "private" | "authenticated";
}

async function safeJson<T>(res: Response): Promise<T> {
  const text = await res.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(
      `Server returned ${res.status}: ${text.slice(0, 140) || res.statusText}`
    );
  }
}

export function AdminProductForm({
  productId,
  onSaved,
  onCancel,
}: {
  productId?: string | null;
  onSaved: () => void;
  onCancel?: () => void;
}) {
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingPreview, setUploadingPreview] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [price, setPrice] = useState("");
  const [discountPercent, setDiscountPercent] = useState("0");
  const [rating, setRating] = useState("4.8");
  const [categoryId, setCategoryId] = useState("");
  const [typeId, setTypeId] = useState("");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [previewImages, setPreviewImages] = useState<PreviewImage[]>([]);
  const [files, setFiles] = useState<AttachedFile[]>([]);
  const [removedFileIds, setRemovedFileIds] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    async function init() {
      setLoading(true);
      try {
        const catRes = await fetch("/api/admin/categories", {
          cache: "no-store",
        });
        const catData = (await catRes.json()) as {
          categories?: CategoryOption[];
        };
        const cats = catData.categories || [];
        if (!active) return;
        setCategories(cats);

        if (productId) {
          const prodRes = await fetch(`/api/admin/products/${productId}`, {
            cache: "no-store",
          });
          if (prodRes.ok) {
            const pData = (await prodRes.json()) as {
              product: {
                title: string;
                slug: string;
                price: number;
                discountPercent: number;
                rating: number;
                categoryId: string;
                typeId: string;
                description: string;
                isActive: boolean;
                previewImages: PreviewImage[];
              };
              files: AttachedFile[];
            };
            if (!active) return;
            setTitle(pData.product.title);
            setSlug(pData.product.slug);
            setPrice(String(pData.product.price));
            setDiscountPercent(String(pData.product.discountPercent ?? 0));
            setRating(String(pData.product.rating ?? 4.8));
            setCategoryId(String(pData.product.categoryId));
            setTypeId(String(pData.product.typeId));
            setDescription(pData.product.description);
            setIsActive(Boolean(pData.product.isActive));
            setPreviewImages(pData.product.previewImages || []);
            setFiles(pData.files || []);
          }
        } else if (cats[0]) {
          setCategoryId(cats[0]._id);
          setTypeId(cats[0].types[0]?._id || "");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [productId]);

  const currentTypes =
    categories.find((c) => c._id === categoryId)?.types || [];

  async function handlePreviewUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    setError(null);
    setUploadingPreview(true);
    try {
      for (const file of Array.from(fileList)) {
        const fd = new FormData();
        fd.append("kind", "preview");
        fd.append("file", file);
        const res = await fetch("/api/admin/upload", {
          method: "POST",
          body: fd,
        });
        const data = await safeJson<{
          publicId?: string;
          url?: string;
          error?: string;
        }>(res);
        if (!res.ok || !data.publicId || !data.url) {
          throw new Error(data.error || `Failed to upload ${file.name}`);
        }
        setPreviewImages((prev) => [
          ...prev,
          { publicId: data.publicId!, url: data.url!, alt: title || file.name },
        ]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Preview upload failed");
    } finally {
      setUploadingPreview(false);
      e.target.value = "";
    }
  }

  async function handleContentFileUpload(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    setError(null);
    setUploadingFile(true);
    try {
      for (const file of Array.from(fileList)) {
        const fd = new FormData();
        fd.append("kind", "content");
        fd.append("file", file);
        const res = await fetch("/api/admin/upload", {
          method: "POST",
          body: fd,
        });
        const data = await safeJson<{
          file?: AttachedFile;
          error?: string;
        }>(res);
        if (!res.ok || !data.file) {
          throw new Error(data.error || `Failed to upload ${file.name}`);
        }
        setFiles((prev) => [...prev, data.file!]);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Content file upload failed"
      );
    } finally {
      setUploadingFile(false);
      e.target.value = "";
    }
  }

  async function removePreview(idx: number) {
    const target = previewImages[idx];
    setPreviewImages((prev) => prev.filter((_, i) => i !== idx));
    // If adding a brand new product, clean up immediately from storage
    if (!productId && target) {
      await fetch("/api/admin/upload", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storageKey: target.publicId,
          resourceType: "image",
          deliveryType: "upload",
        }),
      }).catch(() => {});
    }
  }

  async function removeContentFile(idx: number) {
    const target = files[idx];
    setFiles((prev) => prev.filter((_, i) => i !== idx));
    if (target?._id) {
      setRemovedFileIds((prev) => [...prev, target._id!]);
    } else if (target) {
      await fetch("/api/admin/upload", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storageKey: target.storageKey,
          resourceType: target.resourceType,
          deliveryType: target.deliveryType,
        }),
      }).catch(() => {});
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!categoryId || !typeId) {
      setError(
        "Please select a category and type (create a type in Categories & Types if none exist)."
      );
      return;
    }

    if (files.length === 0) {
      setError("Please upload at least one downloadable content file.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title,
        ...(slug.trim() ? { slug: slug.trim() } : {}),
        description,
        categoryId,
        typeId,
        price: Number(price),
        discountPercent: Number(discountPercent) || 0,
        rating: Number(rating) || 4.8,
        previewImages,
        isActive,
        files,
        ...(productId ? { removedFileIds } : {}),
      };

      const res = await fetch(
        productId ? `/api/admin/products/${productId}` : "/api/admin/products",
        {
          method: productId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const data = await safeJson<{ error?: string }>(res);
      if (!res.ok) {
        throw new Error(data.error || "Could not save product");
      }

      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-60 items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-[#3F72AF]" />
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-[#DBE2EF] bg-white p-3.5 shadow-xs sm:space-y-5 sm:p-6"
    >
      <div className="flex items-center justify-between border-b border-[#DBE2EF]/70 pb-3">
        <h3 className="text-lg font-bold text-[#112D4E]">
          {productId ? "Edit Product" : "Add New Product"}
        </h3>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="text-sm font-medium text-slate-500 hover:text-slate-800"
          >
            Cancel
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Product Title
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Complete Class 12 Mathematics Formula Notes"
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Custom Slug (optional)
          </label>
          <input
            type="text"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="auto-generated-from-title"
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Price (INR)
          </label>
          <input
            type="number"
            required
            min={1}
            step="0.01"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Discount (%)
          </label>
          <input
            type="number"
            min={0}
            max={99}
            value={discountPercent}
            onChange={(e) => setDiscountPercent(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Rating (0 - 5)
          </label>
          <input
            type="number"
            min={0}
            max={5}
            step="0.1"
            value={rating}
            onChange={(e) => setRating(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Main Category
          </label>
          <select
            required
            value={categoryId}
            onChange={(e) => {
              const nextCat = e.target.value;
              setCategoryId(nextCat);
              const firstType =
                categories.find((c) => c._id === nextCat)?.types[0]?._id || "";
              setTypeId(firstType);
            }}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            {categories.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Type (Single)
          </label>
          <select
            required
            value={typeId}
            onChange={(e) => setTypeId(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            {currentTypes.map((t) => (
              <option key={t._id} value={t._id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700">
          Description
        </label>
        <textarea
          required
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe chapters, formats, number of pages/slides, and who it helps..."
          className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
        />
      </div>

      {/* Preview Images */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-bold text-slate-900">Preview Images</h4>
            <p className="text-xs text-slate-500">
              Public watermarked/preview images (JPG, PNG, WEBP).
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-white border border-[#DBE2EF] px-3 py-1.5 text-xs font-semibold text-[#112D4E] hover:bg-[#F9F7F7]">
            {uploadingPreview ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#3F72AF]" />
            ) : (
              <ImagePlus className="h-4 w-4 text-[#3F72AF]" />
            )}
            Upload Images
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              disabled={uploadingPreview}
              onChange={handlePreviewUpload}
              className="hidden"
            />
          </label>
        </div>

        {previewImages.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-3">
            {previewImages.map((img, idx) => (
              <div
                key={img.publicId + idx}
                className="relative h-24 w-32 overflow-hidden rounded-lg border border-slate-200 bg-white"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={img.url}
                  alt={img.alt || "Preview"}
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => removePreview(idx)}
                  aria-label="Remove preview image"
                  className="absolute right-1 top-1 rounded-full bg-red-600 p-1 text-white shadow"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Private Downloadable Content Files */}
      <div className="rounded-xl border border-[#DBE2EF] bg-[#DBE2EF]/35 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-bold text-[#112D4E]">
              Downloadable Content Files (Private Raw Storage)
            </h4>
            <p className="text-xs text-[#112D4E]/75">
              Supports PDF, PPT/PPTX, XLS/XLSX, DOC/DOCX, TXT, JPG/PNG, CSV, MD,
              ZIP. Stored privately and never publicly accessible.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#3F72AF] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#112D4E]">
            {uploadingFile ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
            Upload Content Files
            <input
              type="file"
              accept=".pdf,.ppt,.pptx,.txt,.xls,.xlsx,.doc,.docx,.jpg,.jpeg,.png,.csv,.md,.zip"
              multiple
              disabled={uploadingFile}
              onChange={handleContentFileUpload}
              className="hidden"
            />
          </label>
        </div>

        <div className="mt-3 space-y-2">
          {files.map((f, idx) => (
            <div
              key={(f._id || f.storageKey) + idx}
              className="flex items-center justify-between rounded-lg border border-[#DBE2EF] bg-white px-3 py-2 text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="h-4 w-4 shrink-0 text-[#3F72AF]" />
                <span className="truncate font-semibold text-[#112D4E]">
                  {f.fileName}
                </span>
                <span className="text-[#112D4E]/55">
                  ({formatBytes(f.size)} • {f.deliveryType})
                </span>
              </div>
              <button
                type="button"
                onClick={() => removeContentFile(idx)}
                className="text-red-600 hover:text-red-700"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
          {files.length === 0 && (
            <p className="text-xs text-[#112D4E]/65">No content files uploaded yet.</p>
          )}
        </div>
      </div>

      <label className="inline-flex items-center gap-2 text-sm font-medium text-[#112D4E]">
        <input
          type="checkbox"
          checked={isActive}
          onChange={(e) => setIsActive(e.target.checked)}
          className="h-4 w-4 rounded border-[#DBE2EF] text-[#3F72AF] accent-[#3F72AF]"
        />
        Active (visible in storefront)
      </label>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving || uploadingPreview || uploadingFile}
          className="inline-flex items-center gap-2 rounded-xl bg-[#3F72AF] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#112D4E] disabled:opacity-60"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          {productId ? "Save Changes" : "Create Product"}
        </button>
      </div>
    </form>
  );
}
