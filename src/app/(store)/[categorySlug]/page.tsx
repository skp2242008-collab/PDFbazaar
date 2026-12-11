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

      <section className="border-b border-[#DBE2EF] bg-white">
        <div className="mx-auto max-w-7xl px-2.5 py-4 sm:px-6 sm:py-8">
          <nav
            aria-label="Breadcrumb"
            className="mb-3 flex items-center gap-1.5 text-xs text-[#112D4E]/70 sm:mb-4 sm:text-sm"
          >
            <Link href="/" className="hover:text-[#3F72AF]">
              Home
            </Link>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
            <span className="font-medium text-[#112D4E]">{category.name}</span>
          </nav>

          <div className="flex items-center gap-3 sm:gap-4">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#DBE2EF] text-[#112D4E] sm:h-12 sm:w-12">
              <CategoryIcon name={category.icon} className="h-5 w-5 text-[#3F72AF] sm:h-6 sm:w-6" />
            </span>
            <div>
              <h1 className="text-xl font-extrabold text-[#112D4E] sm:text-3xl">
                {category.name}
              </h1>
              {category.description && (
                <p className="mt-0.5 text-xs text-[#112D4E]/75 sm:mt-1 sm:text-sm">
                  {category.description}
                </p>
              )}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-1.5 sm:mt-6 sm:gap-2">
            <Link
              href={`/${category.slug}`}
              className="rounded-full bg-[#3F72AF] px-3.5 py-1.5 text-xs font-semibold text-white"
            >
              All {category.name}
            </Link>
            {category.types.map((t) => (
              <Link
                key={t._id}
                href={`/${category.slug}/${t.slug}`}
                className="rounded-full border border-[#DBE2EF] bg-[#F9F7F7] px-3.5 py-1.5 text-xs font-medium text-[#112D4E] hover:border-[#3F72AF] hover:bg-[#DBE2EF]/50"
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
