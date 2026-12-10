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
import { formatINR } from "@/lib/utils";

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
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">My Cart</h1>
          <p className="text-sm text-slate-500">
            {user
              ? "Your cart is synced with your account."
              : "Guest cart saved locally in your browser."}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={user ? "/purchases" : "/orders/resend"}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <PackageCheck className="h-4 w-4 text-blue-600" />
            {user ? "My Purchases" : "Guest Purchase Links"}
          </Link>
        </div>
      </div>

      {cartLoading ? (
        <div className="flex min-h-60 items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
        </div>
      ) : cartItems.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <ShoppingBag className="mx-auto h-12 w-12 text-slate-300" />
          <h2 className="mt-3 text-lg font-bold text-slate-900">
            Your cart is empty
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Explore curated notes, presentations, spreadsheets, and templates.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Browse Products
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            {cartItems.map((item) => {
              const hasDiscount =
                item.discountPercent > 0 && item.discountedPrice < item.price;
              const thumb = item.previewImages[0];
              return (
                <div
                  key={item._id}
                  className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row"
                >
                  <div className="h-28 w-full shrink-0 overflow-hidden rounded-xl bg-slate-100 sm:w-36">
                    {thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={thumb.url}
                        alt={thumb.alt || item.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-slate-400">
                        <FileText className="h-8 w-8" />
                      </div>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium">
                        <span className="rounded bg-blue-50 px-2 py-0.5 text-blue-700">
                          {item.category.name}
                        </span>
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-600">
                          {item.type.name}
                        </span>
                      </div>

                      <h2 className="mt-1.5 text-base font-bold text-slate-900">
                        {item.title}
                      </h2>

                      <div className="mt-1 flex items-center gap-3 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1 text-amber-600 font-medium">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                          {item.rating.toFixed(1)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Eye className="h-3.5 w-3.5 text-slate-400" />
                          {item.viewCount.toLocaleString("en-IN")} views
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                      <div className="flex items-baseline gap-2">
                        <span className="text-lg font-extrabold text-slate-900">
                          {formatINR(item.discountedPrice)}
                        </span>
                        {hasDiscount && (
                          <span className="text-xs text-slate-400 line-through">
                            {formatINR(item.price)}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedProduct(item)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Info className="h-3.5 w-3.5" />
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => openCheckout([item])}
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                        >
                          <Zap className="h-3.5 w-3.5" />
                          Buy Now
                        </button>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item._id)}
                          aria-label={`Remove ${item.title} from cart`}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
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
          <div className="h-fit rounded-2xl bg-[#2c3437] p-6 text-white shadow-md">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300">
              Order Summary
            </h2>
            <div className="mt-4 space-y-2.5 text-sm text-slate-300">
              <div className="flex justify-between">
                <span>Items ({cartItems.length})</span>
                <span className="tabular-nums text-white">
                  {formatINR(totalAmount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Delivery</span>
                <span className="text-emerald-300">Instant Digital</span>
              </div>
              <div className="flex justify-between border-t border-white/15 pt-3 text-base font-bold text-white">
                <span>Total Payable</span>
                <span className="tabular-nums text-emerald-400">
                  {formatINR(totalAmount)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => openCheckout(cartItems)}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-600"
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
