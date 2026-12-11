import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ChevronRight } from "lucide-react";
import { getProductBySlug } from "@/lib/queries/catalog";
import {
  buildBreadcrumbJsonLd,
  buildProductJsonLd,
  buildSiteMetadata,
  safeJsonLdStringify,
} from "@/lib/seo/metadata";
import { ProductDetailClient } from "@/components/store/ProductDetailClient";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) {
    return buildSiteMetadata({
      title: "Product Not Found",
      description: "The requested product could not be found.",
      path: `/p/${slug}`,
      noIndex: true,
    });
  }

  return buildSiteMetadata({
    title: `${product.title} (${product.category.name} - ${product.type.name})`,
    description: product.description.slice(0, 155),
    path: `/p/${product.slug}`,
    image: product.previewImages[0]?.url,
  });
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const productJsonLd = buildProductJsonLd(product);
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: product.category.name, path: `/${product.category.slug}` },
    {
      name: product.type.name,
      path: `/${product.category.slug}/${product.type.slug}`,
    },
    { name: product.title, path: `/p/${product.slug}` },
  ]);

  return (
    <div className="mx-auto max-w-6xl px-2.5 py-4 sm:px-6 sm:py-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLdStringify(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLdStringify(breadcrumbJsonLd) }}
      />

      <nav
        aria-label="Breadcrumb"
        className="mb-6 flex flex-wrap items-center gap-1.5 text-sm text-[#112D4E]/70"
      >
        <Link href="/" className="hover:text-[#3F72AF]">
          Home
        </Link>
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
        <Link
          href={`/${product.category.slug}`}
          className="hover:text-[#3F72AF]"
        >
          {product.category.name}
        </Link>
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
        <Link
          href={`/${product.category.slug}/${product.type.slug}`}
          className="hover:text-[#3F72AF]"
        >
          {product.type.name}
        </Link>
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
        <span className="truncate font-medium text-[#112D4E]">
          {product.title}
        </span>
      </nav>

      <ProductDetailClient product={product} />
    </div>
  );
}
