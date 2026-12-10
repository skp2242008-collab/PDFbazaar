import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ChevronRight } from "lucide-react";
import {
  getActiveCategoriesWithTypes,
  getPaginatedProducts,
} from "@/lib/queries/catalog";
import {
  buildBreadcrumbJsonLd,
  buildSiteMetadata,
  safeJsonLdStringify,
} from "@/lib/seo/metadata";
import { StoreCatalog } from "@/components/store/StoreCatalog";
import { CategoryIcon } from "@/components/ui/CategoryIcon";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ categorySlug: string }>;
}): Promise<Metadata> {
  const { categorySlug } = await params;
  const categories = await getActiveCategoriesWithTypes();
  const category = categories.find((c) => c.slug === categorySlug.toLowerCase());

  if (!category) {
    return buildSiteMetadata({
      title: "Category Not Found",
      description: "The requested category does not exist.",
      path: `/${categorySlug}`,
      noIndex: true,
    });
  }

  return buildSiteMetadata({
    title: `${category.name} Digital Downloads`,
    description:
      category.description ||
      `Browse and download curated ${category.name} digital resources on PDFBazaar.`,
    path: `/${category.slug}`,
  });
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ categorySlug: string }>;
}) {
  const { categorySlug } = await params;
  const categories = await getActiveCategoriesWithTypes();
  const category = categories.find((c) => c.slug === categorySlug.toLowerCase());

  if (!category) notFound();

  const initialData = await getPaginatedProducts({
    categorySlug: category.slug,
    page: 1,
    limit: 12,
  });

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: category.name, path: `/${category.slug}` },
  ]);

  return (
    <div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLdStringify(breadcrumbJsonLd) }}
      />

      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
          <nav
            aria-label="Breadcrumb"
            className="mb-4 flex items-center gap-1.5 text-sm text-slate-500"
          >
            <Link href="/" className="hover:text-blue-600">
              Home
            </Link>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
            <span className="font-medium text-slate-900">{category.name}</span>
          </nav>

          <div className="flex items-center gap-4">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <CategoryIcon name={category.icon} className="h-6 w-6" />
            </span>
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
                {category.name}
              </h1>
              {category.description && (
                <p className="mt-1 text-sm text-slate-600">
                  {category.description}
                </p>
              )}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            <Link
              href={`/${category.slug}`}
              className="rounded-full bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white"
            >
              All {category.name}
            </Link>
            {category.types.map((t) => (
              <Link
                key={t._id}
                href={`/${category.slug}/${t.slug}`}
                className="rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
              >
                {t.name}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <StoreCatalog
        categories={categories}
        initialProducts={initialData.products}
        initialPagination={initialData.pagination}
        initialCategorySlug={category.slug}
        showHero={false}
      />
    </div>
  );
}
