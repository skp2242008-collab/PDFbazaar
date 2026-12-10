import {
  getActiveCategoriesWithTypes,
  getPaginatedProducts,
} from "@/lib/queries/catalog";
import { buildSiteMetadata } from "@/lib/seo/metadata";
import { StoreCatalog } from "@/components/store/StoreCatalog";

export const dynamic = "force-dynamic";

export const metadata = buildSiteMetadata({
  title:
    "PDFBazaar – Digital Zaroorat Ka Smart Bazaar!",
  description:
    "Explore curated educational notes, business presentations, financial spreadsheets, and professional templates on PDFBazaar. Instant secure download after checkout.",
  path: "/",
});

export default async function HomePage() {
  let categories: Awaited<ReturnType<typeof getActiveCategoriesWithTypes>> = [];
  let initialData: Awaited<ReturnType<typeof getPaginatedProducts>> = {
    products: [],
    pagination: { page: 1, limit: 12, total: 0, totalPages: 1 },
  };

  try {
    [categories, initialData] = await Promise.all([
      getActiveCategoriesWithTypes(),
      getPaginatedProducts({ page: 1, limit: 12 }),
    ]);
  } catch (err) {
    console.warn("[HomePage] Failed to query catalog:", err);
  }

  return (
    <StoreCatalog
      categories={categories}
      initialProducts={initialData.products}
      initialPagination={initialData.pagination}
      showHero
    />
  );
}
