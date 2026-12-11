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
import { formatINR, optimizePreviewUrl } from "@/lib/utils";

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
    <div className="rounded-2xl border border-[#DBE2EF] bg-white p-3.5 shadow-xs sm:p-8">
      <div className="grid gap-5 sm:gap-8 md:grid-cols-2">
        <div>
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-[#DBE2EF] bg-[#F9F7F7]">
            {images.length > 0 ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={optimizePreviewUrl(images[activeImage]?.url, 1000)}
                alt={images[activeImage]?.alt || product.title}
                className="h-full w-full object-contain"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-[#3F72AF]/50">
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
                  className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-1.5 text-[#112D4E] shadow hover:bg-white"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  aria-label="Next image"
                  onClick={() =>
                    setActiveImage((i) => (i + 1) % images.length)
                  }
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-1.5 text-[#112D4E] shadow hover:bg-white"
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
                      ? "border-[#3F72AF]"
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
              className="rounded-md bg-[#DBE2EF] px-2.5 py-1 text-[#112D4E] hover:bg-[#3F72AF]/20"
            >
              {product.category.name}
            </Link>
            <Link
              href={`/${product.category.slug}/${product.type.slug}`}
              className="rounded-md border border-[#DBE2EF] bg-[#F9F7F7] px-2.5 py-1 text-[#3F72AF] hover:bg-[#DBE2EF]/50"
            >
              {product.type.name}
            </Link>
          </div>

          <h1 className="mt-2.5 text-xl font-extrabold text-[#112D4E] sm:mt-3 sm:text-3xl">
            {product.title}
          </h1>

          <div className="mt-2.5 flex items-center gap-4 text-sm text-[#112D4E]/75 sm:mt-3">
            <span className="inline-flex items-center gap-1 font-semibold text-[#3F72AF]">
              <Star className="h-4 w-4 fill-[#3F72AF] text-[#3F72AF]" />
              {product.rating.toFixed(1)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Eye className="h-4 w-4 text-[#3F72AF]/70" />
              {views.toLocaleString("en-IN")} views
            </span>
          </div>

          <div className="mt-4 flex flex-wrap items-baseline gap-3 rounded-xl border border-[#DBE2EF] bg-[#F9F7F7] p-3.5 sm:mt-5 sm:p-4">
            <span className="text-2xl font-extrabold text-[#112D4E] sm:text-3xl">
              {formatINR(product.discountedPrice)}
            </span>
            {hasDiscount && (
              <>
                <span className="text-base text-[#112D4E]/45 line-through sm:text-lg">
                  {formatINR(product.price)}
                </span>
                <span className="rounded-full bg-[#112D4E] px-3 py-0.5 text-xs font-bold text-[#F9F7F7]">
                  Save {product.discountPercent}%
                </span>
              </>
            )}
          </div>

          <div className="mt-3.5 flex flex-wrap gap-2.5 text-xs text-[#112D4E]/80 sm:mt-4 sm:gap-3">
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#DBE2EF] px-3 py-1.5">
              <Layers className="h-4 w-4 text-[#3F72AF]" />
              <span>
                <strong>{product.fileCount}</strong>{" "}
                {product.fileCount === 1 ? "file" : "files"} included
              </span>
            </div>
            {product.fileFormats.length > 0 && (
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#DBE2EF] px-3 py-1.5">
                <FileText className="h-4 w-4 text-[#3F72AF]" />
                <span>
                  Formats: <strong>{product.fileFormats.join(", ")}</strong>
                </span>
              </div>
            )}
          </div>

          <div className="mt-4 sm:mt-5">
            <h2 className="text-sm font-semibold text-[#112D4E]">
              Product Description
            </h2>
            <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-[#112D4E]/75 sm:mt-2">
              {product.description}
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-2.5 sm:mt-8 sm:grid-cols-2 sm:gap-3">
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
              className={`inline-flex items-center justify-center gap-2 rounded-xl border px-5 py-2.5 text-sm font-semibold transition sm:py-3 ${
                alreadyInCart
                  ? "border-[#3F72AF]/30 bg-[#DBE2EF] text-[#112D4E]"
                  : "border-[#DBE2EF] bg-white text-[#112D4E] hover:bg-[#F9F7F7]"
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
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#3F72AF] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#112D4E] sm:py-3"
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
