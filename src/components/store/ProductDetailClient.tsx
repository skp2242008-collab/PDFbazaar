"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileText,
  Layers,
  ShoppingCart,
  Star,
  Zap,
} from "lucide-react";
import type { PublicProductItem } from "@/lib/queries/catalog";
import { useApp } from "@/components/providers/AppProvider";
import { formatINR } from "@/lib/utils";

export function ProductDetailClient({
  product,
}: {
  product: PublicProductItem;
}) {
  const { addToCart, isInCart, openCheckout } = useApp();
  const [activeImage, setActiveImage] = useState(0);
  const [views, setViews] = useState(product.viewCount);
  const [adding, setAdding] = useState(false);

  const images = product.previewImages;
  const hasDiscount =
    product.discountPercent > 0 && product.discountedPrice < product.price;
  const alreadyInCart = isInCart(product._id);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/products/${encodeURIComponent(product._id)}/view`, {
      method: "POST",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { viewCount?: number } | null) => {
        if (!cancelled && data && typeof data.viewCount === "number") {
          setViews(data.viewCount);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [product._id]);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-8">
      <div className="grid gap-8 md:grid-cols-2">
        <div>
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
            {images.length > 0 ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={images[activeImage]?.url}
                alt={images[activeImage]?.alt || product.title}
                className="h-full w-full object-contain"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-slate-400">
                <FileText className="h-16 w-16" />
              </div>
            )}

            {images.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous image"
                  onClick={() =>
                    setActiveImage((i) =>
                      i === 0 ? images.length - 1 : i - 1
                    )
                  }
                  className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-1.5 text-slate-800 shadow hover:bg-white"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  aria-label="Next image"
                  onClick={() =>
                    setActiveImage((i) => (i + 1) % images.length)
                  }
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-1.5 text-slate-800 shadow hover:bg-white"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}
          </div>

          {images.length > 1 && (
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
              {images.map((img, idx) => (
                <button
                  key={img.publicId + idx}
                  type="button"
                  onClick={() => setActiveImage(idx)}
                  className={`h-16 w-24 shrink-0 overflow-hidden rounded-lg border-2 ${
                    idx === activeImage
                      ? "border-blue-600"
                      : "border-transparent opacity-70 hover:opacity-100"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.url}
                    alt={img.alt || `${product.title} preview ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <Link
              href={`/${product.category.slug}`}
              className="rounded-md bg-blue-50 px-2.5 py-1 text-blue-700 hover:bg-blue-100"
            >
              {product.category.name}
            </Link>
            <Link
              href={`/${product.category.slug}/${product.type.slug}`}
              className="rounded-md bg-slate-100 px-2.5 py-1 text-slate-700 hover:bg-slate-200"
            >
              {product.type.name}
            </Link>
          </div>

          <h1 className="mt-3 text-2xl font-extrabold text-slate-900 sm:text-3xl">
            {product.title}
          </h1>

          <div className="mt-3 flex items-center gap-4 text-sm text-slate-600">
            <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              {product.rating.toFixed(1)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Eye className="h-4 w-4 text-slate-400" />
              {views.toLocaleString("en-IN")} views
            </span>
          </div>

          <div className="mt-5 flex flex-wrap items-baseline gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <span className="text-3xl font-extrabold text-slate-900">
              {formatINR(product.discountedPrice)}
            </span>
            {hasDiscount && (
              <>
                <span className="text-lg text-slate-400 line-through">
                  {formatINR(product.price)}
                </span>
                <span className="rounded-full bg-emerald-100 px-3 py-0.5 text-xs font-bold text-emerald-700">
                  Save {product.discountPercent}%
                </span>
              </>
            )}
          </div>

          <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-600">
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5">
              <Layers className="h-4 w-4 text-blue-600" />
              <span>
                <strong>{product.fileCount}</strong>{" "}
                {product.fileCount === 1 ? "file" : "files"} included
              </span>
            </div>
            {product.fileFormats.length > 0 && (
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5">
                <FileText className="h-4 w-4 text-blue-600" />
                <span>
                  Formats: <strong>{product.fileFormats.join(", ")}</strong>
                </span>
              </div>
            )}
          </div>

          <div className="mt-5">
            <h2 className="text-sm font-semibold text-slate-900">
              Product Description
            </h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">
              {product.description}
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              disabled={adding}
              onClick={async () => {
                if (alreadyInCart) return;
                setAdding(true);
                try {
                  await addToCart(product);
                } finally {
                  setAdding(false);
                }
              }}
              className={`inline-flex items-center justify-center gap-2 rounded-xl border px-5 py-3 text-sm font-semibold transition ${
                alreadyInCart
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
              }`}
            >
              {alreadyInCart ? (
                <>
                  <Check className="h-4 w-4" />
                  Added to Cart
                </>
              ) : (
                <>
                  <ShoppingCart className="h-4 w-4" />
                  Add to Cart
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => openCheckout([product])}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-600"
            >
              <Zap className="h-4 w-4" />
              Buy Now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
