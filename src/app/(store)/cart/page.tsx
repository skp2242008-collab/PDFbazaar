"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Eye,
  FileText,
  Info,
  Loader2,
  PackageCheck,
  ShoppingBag,
  Star,
  Trash2,
  Zap,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import type { PublicProductItem } from "@/lib/queries/catalog";
import { formatINR, optimizePreviewUrl } from "@/lib/utils";

const ProductModal = dynamic(
  () => import("@/components/store/ProductModal"),
  { ssr: false }
);

export default function CartPage() {
  const { user, cartItems, cartLoading, removeFromCart, openCheckout } =
    useApp();
  const [selectedProduct, setSelectedProduct] =
    useState<PublicProductItem | null>(null);

  const totalAmount = cartItems.reduce(
    (sum, item) => sum + item.discountedPrice,
    0
  );

  return (
    <div className="mx-auto max-w-5xl px-2.5 py-4 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DBE2EF] pb-3.5 sm:pb-4">
        <div>
          <h1 className="text-xl font-extrabold text-[#112D4E] sm:text-2xl">My Cart</h1>
          <p className="text-xs text-[#112D4E]/75 sm:text-sm">
            {user
              ? "Your cart is synced with your account."
              : "Guest cart saved locally in your browser."}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={user ? "/purchases" : "/orders/resend"}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DBE2EF] bg-white px-3 py-1.5 text-xs font-semibold text-[#112D4E] hover:bg-[#DBE2EF]/50 sm:gap-2 sm:px-4 sm:py-2 sm:text-sm"
          >
            <PackageCheck className="h-4 w-4 text-[#3F72AF]" />
            {user ? "My Purchases" : "Guest Purchase Links"}
          </Link>
        </div>
      </div>

      {cartLoading ? (
        <div className="flex min-h-60 items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-[#3F72AF]" />
        </div>
      ) : cartItems.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-[#DBE2EF] bg-white px-4 py-12 text-center sm:mt-8 sm:px-6 sm:py-16">
          <ShoppingBag className="mx-auto h-12 w-12 text-[#3F72AF]/60" />
          <h2 className="mt-3 text-lg font-bold text-[#112D4E]">
            Your cart is empty
          </h2>
          <p className="mt-1 text-sm text-[#112D4E]/70">
            Explore curated notes, presentations, spreadsheets, and templates.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex rounded-xl bg-[#3F72AF] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#112D4E]"
          >
            Browse Products
          </Link>
        </div>
      ) : (
        <div className="mt-4 grid gap-4 sm:mt-6 sm:gap-6 lg:grid-cols-3">
          <div className="space-y-3 sm:space-y-4 lg:col-span-2">
            {cartItems.map((item) => {
              const hasDiscount =
                item.discountPercent > 0 && item.discountedPrice < item.price;
              const thumb = item.previewImages[0];
              return (
                <div
                  key={item._id}
                  className="flex flex-col gap-3 rounded-2xl border border-[#DBE2EF] bg-white p-3 shadow-xs sm:flex-row sm:gap-4 sm:p-4"
                >
                  <div className="h-28 w-full shrink-0 overflow-hidden rounded-xl bg-[#F9F7F7] sm:w-36">
                    {thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={optimizePreviewUrl(thumb.url, 400)}
                        alt={thumb.alt || item.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[#3F72AF]/50">
                        <FileText className="h-8 w-8" />
                      </div>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium">
                        <span className="rounded bg-[#DBE2EF] px-2 py-0.5 text-[#112D4E]">
                          {item.category.name}
                        </span>
                        <span className="rounded border border-[#DBE2EF] bg-[#F9F7F7] px-2 py-0.5 text-[#3F72AF]">
                          {item.type.name}
                        </span>
                      </div>

                      <h2 className="mt-1.5 text-sm font-bold text-[#112D4E] sm:text-base">
                        {item.title}
                      </h2>

                      <div className="mt-1 flex items-center gap-3 text-xs text-[#112D4E]/75">
                        <span className="inline-flex items-center gap-1 font-medium text-[#3F72AF]">
                          <Star className="h-3.5 w-3.5 fill-[#3F72AF] text-[#3F72AF]" />
                          {item.rating.toFixed(1)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Eye className="h-3.5 w-3.5 text-[#3F72AF]/70" />
                          {item.viewCount.toLocaleString("en-IN")} views
                        </span>
                      </div>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#DBE2EF]/70 pt-2.5 sm:mt-3 sm:pt-3">
                      <div className="flex items-baseline gap-2">
                        <span className="text-base font-extrabold text-[#112D4E] sm:text-lg">
                          {formatINR(item.discountedPrice)}
                        </span>
                        {hasDiscount && (
                          <span className="text-xs text-[#112D4E]/45 line-through">
                            {formatINR(item.price)}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedProduct(item)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#DBE2EF] px-2.5 py-1.5 text-xs font-medium text-[#112D4E] hover:bg-[#F9F7F7]"
                        >
                          <Info className="h-3.5 w-3.5" />
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => openCheckout([item])}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#3F72AF] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#112D4E]"
                        >
                          <Zap className="h-3.5 w-3.5" />
                          Buy Now
                        </button>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item._id)}
                          aria-label={`Remove ${item.title} from cart`}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Summary Box */}
          <div className="h-fit rounded-2xl bg-[#112D4E] p-4 text-white shadow-md sm:p-6">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#DBE2EF]">
              Order Summary
            </h2>
            <div className="mt-4 space-y-2.5 text-sm text-[#F9F7F7]/80">
              <div className="flex justify-between">
                <span>Items ({cartItems.length})</span>
                <span className="tabular-nums text-white">
                  {formatINR(totalAmount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Delivery</span>
                <span className="text-[#DBE2EF]">Instant Digital</span>
              </div>
              <div className="flex justify-between border-t border-white/15 pt-3 text-base font-bold text-white">
                <span>Total Payable</span>
                <span className="tabular-nums text-[#DBE2EF]">
                  {formatINR(totalAmount)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => openCheckout(cartItems)}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#3F72AF] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#2c568a]"
            >
              <Zap className="h-4 w-4" />
              Checkout All ({cartItems.length})
            </button>
          </div>
        </div>
      )}

      {selectedProduct && (
        <ProductModal
          product={selectedProduct}
          onClose={() => setSelectedProduct(null)}
        />
      )}
    </div>
  );
}
