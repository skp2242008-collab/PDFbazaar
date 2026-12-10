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

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ categorySlug: string; typeSlug: string }>;
}): Promise<Metadata> {
  const { categorySlug, typeSlug } = await params;
  const categories = await getActiveCategoriesWithTypes();
  const category = categories.find((c) => c.slug === categorySlug.toLowerCase());
  const typeObj = category?.types.find((t) => t.slug === typeSlug.toLowerCase());

  if (!category || !typeObj) {
    return buildSiteMetadata({
      title: "Collection Not Found",
      description: "The requested product collection does not exist.",
      path: `/${categorySlug}/${typeSlug}`,
      noIndex: true,
    });
  }

  return buildSiteMetadata({
    title: `${typeObj.name} ${category.name} Downloads`,
    description: `Explore and download ${typeObj.name} ${category.name.toLowerCase()} digital resources on PDFBazaar.`,
    path: `/${category.slug}/${typeObj.slug}`,
  });
}

export default async function CategoryTypePage({
  params,
}: {
  params: Promise<{ categorySlug: string; typeSlug: string }>;
}) {
  const { categorySlug, typeSlug } = await params;
  const categories = await getActiveCategoriesWithTypes();
  const category = categories.find((c) => c.slug === categorySlug.toLowerCase());
  const typeObj = category?.types.find((t) => t.slug === typeSlug.toLowerCase());

  if (!category || !typeObj) notFound();

  const initialData = await getPaginatedProducts({
    categorySlug: category.slug,
    typeSlug: typeObj.slug,
    page: 1,
    limit: 12,
  });

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: category.name, path: `/${category.slug}` },
    { name: typeObj.name, path: `/${category.slug}/${typeObj.slug}` },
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
            className="mb-4 flex flex-wrap items-center gap-1.5 text-sm text-slate-500"
          >
            <Link href="/" className="hover:text-blue-600">
              Home
            </Link>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
            <Link href={`/${category.slug}`} className="hover:text-blue-600">
              {category.name}
            </Link>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
            <span className="font-medium text-slate-900">{typeObj.name}</span>
          </nav>

          <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
            {typeObj.name} — {category.name}
          </h1>

          <div className="mt-5 flex flex-wrap gap-2">
            <Link
              href={`/${category.slug}`}
              className="rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50"
            >
              All {category.name}
            </Link>
            {category.types.map((t) => (
              <Link
                key={t._id}
                href={`/${category.slug}/${t.slug}`}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                  t.slug === typeObj.slug
                    ? "bg-blue-600 text-white"
                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-300 hover:bg-blue-50"
                }`}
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
        initialTypeSlug={typeObj.slug}
        showHero={false}
      />
    </div>
  );
}
