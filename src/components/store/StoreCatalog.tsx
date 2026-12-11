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
        <section className="border-b border-[#DBE2EF] bg-white">
          {/* 4.00:1 Hero Banner with public/hero.png background */}
          <div className="relative flex min-h-[210px] w-full items-center overflow-hidden bg-[#112D4E] sm:aspect-[4/1]">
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
              className="absolute inset-0 bg-gradient-to-b from-[#112D4E]/75 via-[#112D4E]/55 to-[#112D4E]/85"
              aria-hidden="true"
            />

            <div className="relative z-10 mx-auto w-full max-w-7xl px-2.5 py-4 sm:px-6 sm:py-6">
              <div className="mx-auto max-w-3xl text-center">
                <h1 className="text-xl font-extrabold tracking-tight text-[#F9F7F7] drop-shadow-sm sm:text-4xl lg:text-5xl">
                  Digital Zaroorat Ka Smart Bazaar!
                </h1>
                <p className="mt-1.5 text-xs text-[#DBE2EF] drop-shadow-xs sm:mt-2 sm:text-base">
                  Curated study notes, ready-to-present decks, smart Excel
                  trackers, and crisp templates. Pay securely in INR and
                  download immediately.
                </p>

                {/* Search + Only Two Filters: Category and Type */}
                <form
                  onSubmit={handleSearchSubmit}
                  className="mx-auto mt-3 flex max-w-3xl flex-col gap-1.5 rounded-2xl border border-[#DBE2EF] bg-[#F9F7F7]/95 p-1.5 shadow-lg backdrop-blur-xs sm:mt-4 sm:flex-row sm:items-center sm:gap-2 sm:p-2"
                >
                  <div className="flex flex-1 items-center gap-2 px-1.5">
                    <Search
                      className="h-4 w-4 shrink-0 text-[#3F72AF] sm:h-5 sm:w-5"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search notes, pitch decks, spreadsheets, resumes..."
                      aria-label="Search digital products"
                      className="w-full bg-transparent py-1 text-sm text-[#112D4E] outline-none placeholder:text-[#112D4E]/50 sm:py-1.5"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-nowrap sm:items-center sm:gap-2">
                    <select
                      aria-label="Filter by Category"
                      value={activeCategory}
                      onChange={(e) => handleCategoryChange(e.target.value)}
                      className="w-full rounded-xl border border-[#DBE2EF] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#112D4E] outline-none transition focus:border-[#3F72AF] sm:w-36 sm:py-2"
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
                      className="w-full rounded-xl border border-[#DBE2EF] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#112D4E] outline-none transition focus:border-[#3F72AF] sm:w-40 sm:py-2"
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
                      className="col-span-2 shrink-0 rounded-xl bg-[#3F72AF] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#112D4E] sm:col-span-1 sm:text-sm"
                    >
                      Search
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>

          {/* Compact Horizontal Pill-Style Category Navigation */}
          <div className="mx-auto max-w-7xl px-2.5 py-2.5 sm:px-6 sm:py-3">
            <nav
              aria-label="Product categories"
              className="flex flex-nowrap items-center gap-1.5 overflow-x-auto sm:gap-2"
            >
              <button
                type="button"
                onClick={() => handleCategoryChange("")}
                className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1 text-xs font-semibold transition sm:px-4 sm:py-1.5 sm:text-sm ${
                  activeCategory === ""
                    ? "border border-[#3F72AF] bg-[#3F72AF] text-white shadow-xs"
                    : "border border-[#DBE2EF] bg-[#DBE2EF]/60 text-[#112D4E] hover:bg-[#DBE2EF]"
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
                    className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1 text-xs font-semibold transition sm:px-4 sm:py-1.5 sm:text-sm ${
                      isActive
                        ? "border border-[#3F72AF] bg-[#3F72AF] text-white shadow-xs"
                        : "border border-[#DBE2EF] bg-[#DBE2EF]/60 text-[#112D4E] hover:bg-[#DBE2EF]"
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
      <section className="mx-auto max-w-7xl px-2.5 py-4 sm:px-6 sm:py-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 sm:mb-5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-[#112D4E] sm:text-xl">
              {selectedCategoryName}
              {selectedTypeName ? ` — ${selectedTypeName}` : ""}
            </h2>
            <span className="rounded-full bg-[#DBE2EF] px-2.5 py-0.5 text-xs font-semibold text-[#112D4E]">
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
                className="text-xs font-semibold text-[#3F72AF] hover:underline sm:text-sm"
              >
                Reset filters
              </button>
            )}
        </div>

        {loading ? (
          <div className="flex min-h-48 items-center justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-[#3F72AF]" />
          </div>
        ) : products.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#DBE2EF] bg-white px-4 py-10 text-center sm:px-6 sm:py-14">
            <p className="text-base font-semibold text-[#112D4E]">
              No products found matching your selection.
            </p>
            <p className="mt-1 text-sm text-[#3F72AF]">
              Try choosing &ldquo;All&rdquo; or adjusting your Category and Type
              filters.
            </p>
          </div>
        ) : (
          <div className="grid gap-3.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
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
          <div className="mt-6 flex items-center justify-center gap-3 sm:mt-8">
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
              className="inline-flex items-center gap-1 rounded-xl border border-[#DBE2EF] bg-white px-3 py-1.5 text-xs font-medium text-[#112D4E] hover:bg-[#DBE2EF]/50 disabled:opacity-50 sm:px-3.5 sm:py-2 sm:text-sm"
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </button>
            <span className="text-xs font-medium text-[#112D4E]/75 sm:text-sm">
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
              className="inline-flex items-center gap-1 rounded-xl border border-[#DBE2EF] bg-white px-3 py-1.5 text-xs font-medium text-[#112D4E] hover:bg-[#DBE2EF]/50 disabled:opacity-50 sm:px-3.5 sm:py-2 sm:text-sm"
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
