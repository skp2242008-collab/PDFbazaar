"use client";

import React, { useCallback, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Search,
} from "lucide-react";
import type {
  PublicCategoryItem,
  PublicProductItem,
  PublicTypeItem,
} from "@/lib/queries/catalog";
import { ProductCard } from "@/components/store/ProductCard";

const ProductModal = dynamic(
  () => import("@/components/store/ProductModal"),
  { ssr: false }
);

interface PaginationState {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export function StoreCatalog({
  categories,
  initialProducts,
  initialPagination,
  initialCategorySlug = "",
  initialTypeSlug = "",
  showHero = true,
}: {
  categories: PublicCategoryItem[];
  initialProducts: PublicProductItem[];
  initialPagination: PaginationState;
  initialCategorySlug?: string;
  initialTypeSlug?: string;
  showHero?: boolean;
}) {
  const [products, setProducts] = useState<PublicProductItem[]>(initialProducts);
  const [pagination, setPagination] =
    useState<PaginationState>(initialPagination);
  const [activeCategory, setActiveCategory] = useState(initialCategorySlug);
  const [activeType, setActiveType] = useState(initialTypeSlug || "all");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [selectedProduct, setSelectedProduct] =
    useState<PublicProductItem | null>(null);

  const restoreUrlRef = useRef<string>("/");

  // Available types: either the selected category's types, or unique DB types across all categories
  const availableTypes = useMemo<PublicTypeItem[]>(() => {
    if (activeCategory) {
      return (
        categories.find((c) => c.slug === activeCategory)?.types ?? []
      );
    }
    const seen = new Map<string, PublicTypeItem>();
    for (const cat of categories) {
      for (const t of cat.types) {
        if (!seen.has(t.slug)) {
          seen.set(t.slug, t);
        }
      }
    }
    return Array.from(seen.values());
  }, [categories, activeCategory]);

  const fetchProducts = useCallback(
    async (opts: {
      categorySlug: string;
      typeSlug: string;
      q: string;
      page: number;
    }) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (opts.categorySlug) params.set("category", opts.categorySlug);
        if (opts.typeSlug && opts.typeSlug !== "all") {
          params.set("type", opts.typeSlug);
        }
        if (opts.q.trim()) params.set("q", opts.q.trim());
        params.set("page", String(opts.page));
        params.set("limit", String(pagination.limit || 12));

        const res = await fetch(`/api/products?${params.toString()}`);
        if (res.ok) {
          const data = (await res.json()) as {
            products: PublicProductItem[];
            pagination: PaginationState;
          };
          setProducts(data.products);
          setPagination(data.pagination);
        }
      } finally {
        setLoading(false);
      }
    },
    [pagination.limit]
  );

  function handleCategoryChange(nextCategorySlug: string) {
    let nextType = activeType || "all";
    if (nextCategorySlug && nextType !== "all") {
      const catTypes =
        categories.find((c) => c.slug === nextCategorySlug)?.types ?? [];
      if (!catTypes.some((t) => t.slug === nextType)) {
        nextType = "all";
      }
    }

    setActiveCategory(nextCategorySlug);
    setActiveType(nextType);
    fetchProducts({
      categorySlug: nextCategorySlug,
      typeSlug: nextType,
      q: searchQuery,
      page: 1,
    });
  }

  function handleTypeChange(nextTypeSlug: string) {
    setActiveType(nextTypeSlug);
    fetchProducts({
      categorySlug: activeCategory,
      typeSlug: nextTypeSlug,
      q: searchQuery,
      page: 1,
    });
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    fetchProducts({
      categorySlug: activeCategory,
      typeSlug: activeType,
      q: searchQuery,
      page: 1,
    });
  }

  function openProductModal(product: PublicProductItem) {
    if (typeof window !== "undefined") {
      restoreUrlRef.current =
        window.location.pathname + window.location.search;
      window.history.pushState(null, "", `/p/${product.slug}`);
    }
    setSelectedProduct(product);
  }

  function closeProductModal() {
    setSelectedProduct(null);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", restoreUrlRef.current || "/");
    }
  }

  const handleViewCountUpdated = useCallback(
    (productId: string, nextCount: number) => {
      setProducts((prev) =>
        prev.map((p) =>
          p._id === productId ? { ...p, viewCount: nextCount } : p
        )
      );
    },
    []
  );

  const selectedCategoryName = activeCategory
    ? categories.find((c) => c.slug === activeCategory)?.name ||
      activeCategory.toUpperCase()
    : "All Digital Products";

  const selectedTypeName =
    activeType && activeType !== "all"
      ? availableTypes.find((t) => t.slug === activeType)?.name || activeType
      : "";

  return (
    <div>
      {showHero && (
        <section className="border-b border-slate-200 bg-white">
          {/* 4.00:1 Hero Banner with public/hero.png background */}
          <div className="relative flex w-full items-center overflow-hidden bg-[#2c3437] min-h-[250px] sm:aspect-[4/1]">
            <Image
              src="/hero.png"
              alt="PDFBazaar Hero Banner"
              fill
              priority
              sizes="100vw"
              quality={78}
              className="object-cover object-center"
            />
            <div
              className="absolute inset-0 bg-gradient-to-b from-slate-950/60 via-slate-950/50 to-slate-950/75"
              aria-hidden="true"
            />

            <div className="relative z-10 mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
              <div className="mx-auto max-w-3xl text-center">
                <h1 className="text-2xl font-extrabold tracking-tight text-white drop-shadow-sm sm:text-4xl lg:text-5xl">
                  Digital Zaroorat Ka Smart Bazaar!
                </h1>
                <p className="mt-2 text-sm text-slate-100/95 drop-shadow-xs sm:text-base">
                  Curated study notes, ready-to-present decks, smart Excel
                  trackers, and crisp templates. Pay securely in INR and
                  download immediately.
                </p>

                {/* Search + Only Two Filters: Category and Type */}
                <form
                  onSubmit={handleSearchSubmit}
                  className="mx-auto mt-4 flex max-w-3xl flex-col gap-2 rounded-2xl border border-white/25 bg-white/95 p-2 shadow-lg backdrop-blur-xs sm:flex-row sm:items-center"
                >
                  <div className="flex flex-1 items-center gap-2 px-1">
                    <Search
                      className="h-5 w-5 shrink-0 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search notes, pitch decks, spreadsheets, resumes..."
                      aria-label="Search digital products"
                      className="w-full bg-transparent py-1.5 text-sm text-slate-900 outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-nowrap sm:items-center">
                    <select
                      aria-label="Filter by Category"
                      value={activeCategory}
                      onChange={(e) => handleCategoryChange(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-800 outline-none transition focus:border-orange-500 focus:bg-white sm:w-36"
                    >
                      <option value="">All Categories</option>
                      {categories.map((cat) => (
                        <option key={cat._id} value={cat.slug}>
                          {cat.name}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Filter by Type"
                      value={activeType}
                      onChange={(e) => handleTypeChange(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-800 outline-none transition focus:border-orange-500 focus:bg-white sm:w-40"
                    >
                      <option value="all">All Types</option>
                      {availableTypes.map((t) => (
                        <option key={t._id} value={t.slug}>
                          {t.name}
                        </option>
                      ))}
                    </select>

                    <button
                      type="submit"
                      className="col-span-2 shrink-0 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 sm:col-span-1"
                    >
                      Search
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>

          {/* Compact Horizontal Pill-Style Category Navigation */}
          <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6">
            <nav
              aria-label="Product categories"
              className="flex items-center gap-2 overflow-x-auto flex-nowrap"
            >
              <button
                type="button"
                onClick={() => handleCategoryChange("")}
                className={`shrink-0 whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-semibold transition sm:text-sm ${
                  activeCategory === ""
                    ? "border border-orange-500 bg-orange-500 text-white shadow-xs"
                    : "border border-slate-200 bg-slate-100 text-slate-800 hover:bg-slate-200/70"
                }`}
              >
                All
              </button>

              {categories.map((cat) => {
                const isActive = activeCategory === cat.slug;
                return (
                  <button
                    key={cat._id}
                    type="button"
                    onClick={() => handleCategoryChange(cat.slug)}
                    className={`shrink-0 whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-semibold transition sm:text-sm ${
                      isActive
                        ? "border border-orange-500 bg-orange-500 text-white shadow-xs"
                        : "border border-slate-200 bg-slate-100 text-slate-800 hover:bg-slate-200/70"
                    }`}
                  >
                    {cat.name}
                  </button>
                );
              })}
            </nav>
          </div>
        </section>
      )}

      {/* Catalog Grid */}
      <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold text-slate-900 sm:text-xl">
              {selectedCategoryName}
              {selectedTypeName ? ` — ${selectedTypeName}` : ""}
            </h2>
            <span className="rounded-full bg-slate-200/70 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
              {pagination.total}
            </span>
          </div>

          {showHero &&
            (activeCategory ||
              (activeType && activeType !== "all") ||
              searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setActiveCategory("");
                  setActiveType("all");
                  setSearchQuery("");
                  fetchProducts({
                    categorySlug: "",
                    typeSlug: "all",
                    q: "",
                    page: 1,
                  });
                }}
                className="text-sm font-medium text-blue-600 hover:underline"
              >
                Reset filters
              </button>
            )}
        </div>

        {loading ? (
          <div className="flex min-h-56 items-center justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
          </div>
        ) : products.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <p className="text-base font-semibold text-slate-800">
              No products found matching your selection.
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Try choosing &ldquo;All&rdquo; or adjusting your Category and Type
              filters.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {products.map((product) => (
              <ProductCard
                key={product._id}
                product={product}
                onSelect={openProductModal}
              />
            ))}
          </div>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="mt-8 flex items-center justify-center gap-3">
            <button
              type="button"
              disabled={pagination.page <= 1 || loading}
              onClick={() =>
                fetchProducts({
                  categorySlug: activeCategory,
                  typeSlug: activeType,
                  q: searchQuery,
                  page: pagination.page - 1,
                })
              }
              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </button>
            <span className="text-sm font-medium text-slate-600">
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <button
              type="button"
              disabled={pagination.page >= pagination.totalPages || loading}
              onClick={() =>
                fetchProducts({
                  categorySlug: activeCategory,
                  typeSlug: activeType,
                  q: searchQuery,
                  page: pagination.page + 1,
                })
              }
              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </section>

      {selectedProduct && (
        <ProductModal
          product={selectedProduct}
          onClose={closeProductModal}
          onViewCountUpdated={handleViewCountUpdated}
        />
      )}
    </div>
  );
}
