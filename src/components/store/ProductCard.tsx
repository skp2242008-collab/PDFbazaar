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
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-[#DBE2EF] bg-white shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#3F72AF] hover:shadow-md">
      <button
        type="button"
        onClick={() => onSelect(product)}
        className="flex flex-1 flex-col text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3F72AF]"
      >
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#DBE2EF]/50">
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
            <div className="flex h-full w-full items-center justify-center text-[#3F72AF]">
              <FileText className="h-10 w-10" aria-hidden="true" />
            </div>
          )}

          {hasDiscount && (
            <span className="absolute left-2.5 top-2.5 rounded-full bg-[#112D4E] px-2.5 py-0.5 text-[11px] font-bold text-white shadow-sm">
              {product.discountPercent}% OFF
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col p-3 pb-2.5 sm:p-4 sm:pb-3">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium sm:text-xs">
            <span className="rounded-md bg-[#DBE2EF] px-2 py-0.5 text-[#112D4E]">
              {product.category.name}
            </span>
            <span className="rounded-md bg-[#F9F7F7] border border-[#DBE2EF] px-2 py-0.5 text-[#3F72AF]">
              {product.type.name}
            </span>
          </div>

          <h3 className="mt-2 line-clamp-2 text-sm font-bold text-[#112D4E] group-hover:text-[#3F72AF] sm:mt-2.5 sm:text-base">
            {product.title}
          </h3>

          <div className="mt-auto flex items-center justify-between pt-2.5 text-xs text-[#112D4E]/70">
            <span className="inline-flex items-center gap-1 font-medium text-[#3F72AF]">
              <Star className="h-3.5 w-3.5 fill-[#3F72AF] text-[#3F72AF]" />
              {product.rating.toFixed(1)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Eye className="h-3.5 w-3.5 text-[#3F72AF]" />
              {product.viewCount.toLocaleString("en-IN")} views
            </span>
          </div>
        </div>
      </button>

      <div className="flex items-center justify-between gap-2 border-t border-[#DBE2EF] px-3 py-2.5 sm:px-4 sm:py-3">
        <div className="flex min-w-0 items-baseline gap-1.5 sm:gap-2">
          <span className="text-base font-extrabold text-[#112D4E] sm:text-lg">
            {formatINR(product.discountedPrice)}
          </span>
          {hasDiscount && (
            <span className="text-xs text-[#3F72AF]/60 line-through sm:text-sm">
              {formatINR(product.price)}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => openCheckout([product])}
          className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#3F72AF] px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-[#112D4E] sm:px-3.5"
        >
          <Zap className="h-3.5 w-3.5" aria-hidden="true" />
          Buy Now
        </button>
      </div>
    </article>
  );
}
