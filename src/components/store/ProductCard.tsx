"use client";

import React from "react";
import { Eye, FileText, Star, Zap } from "lucide-react";
import type { PublicProductItem } from "@/lib/queries/catalog";
import { useApp } from "@/components/providers/AppProvider";
import { formatINR, optimizePreviewUrl } from "@/lib/utils";

export function ProductCard({
  product,
  onSelect,
}: {
  product: PublicProductItem;
  onSelect: (product: PublicProductItem) => void;
}) {
  const { openCheckout } = useApp();
  const thumb = product.previewImages[0];
  const hasDiscount =
    product.discountPercent > 0 && product.discountedPrice < product.price;

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition-all hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md">
      <button
        type="button"
        onClick={() => onSelect(product)}
        className="flex flex-1 flex-col text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
      >
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
          {thumb ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={optimizePreviewUrl(thumb.url, 640)}
              alt={thumb.alt || product.title}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-slate-400">
              <FileText className="h-10 w-10" aria-hidden="true" />
            </div>
          )}

          {hasDiscount && (
            <span className="absolute left-3 top-3 rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-bold text-white shadow-sm">
              {product.discountPercent}% OFF
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col p-4 pb-3">
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium">
            <span className="rounded-md bg-blue-50 px-2 py-0.5 text-blue-700">
              {product.category.name}
            </span>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-600">
              {product.type.name}
            </span>
          </div>

          <h3 className="mt-2.5 line-clamp-2 text-base font-bold text-slate-900 group-hover:text-blue-600">
            {product.title}
          </h3>

          <div className="mt-auto pt-3 flex items-center justify-between text-xs text-slate-500">
            <span className="inline-flex items-center gap-1 font-medium text-amber-600">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              {product.rating.toFixed(1)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Eye className="h-3.5 w-3.5 text-slate-400" />
              {product.viewCount.toLocaleString("en-IN")} views
            </span>
          </div>
        </div>
      </button>

      <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-4 py-3">
        <div className="flex items-baseline gap-2 min-w-0">
          <span className="text-lg font-extrabold text-slate-900">
            {formatINR(product.discountedPrice)}
          </span>
          {hasDiscount && (
            <span className="text-xs text-slate-400 line-through sm:text-sm">
              {formatINR(product.price)}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => openCheckout([product])}
          className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-emerald-600"
        >
          <Zap className="h-3.5 w-3.5" aria-hidden="true" />
          Buy Now
        </button>
      </div>
    </article>
  );
}
