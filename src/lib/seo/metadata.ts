import type { Metadata } from "next";
import { getPublicSiteMeta } from "@/lib/env";
import type { PublicProductItem } from "@/lib/queries/catalog";

export function buildSiteMetadata(opts: {
  title: string;
  description: string;
  path: string;
  image?: string;
  noIndex?: boolean;
}): Metadata {
  const { appName, appUrl } = getPublicSiteMeta();
  const baseUrl = appUrl.replace(/\/$/, "");
  const canonical = `${baseUrl}${opts.path.startsWith("/") ? opts.path : `/${opts.path}`}`;

  return {
    title: opts.title,
    description: opts.description,
    alternates: opts.noIndex ? undefined : { canonical },
    robots: opts.noIndex
      ? { index: false, follow: false }
      : { index: true, follow: true },
    openGraph: {
      title: opts.title,
      description: opts.description,
      url: canonical,
      siteName: appName,
      type: "website",
      ...(opts.image ? { images: [{ url: opts.image }] } : {}),
    },
    twitter: {
      card: opts.image ? "summary_large_image" : "summary",
      title: opts.title,
      description: opts.description,
      ...(opts.image ? { images: [opts.image] } : {}),
    },
  };
}

export function buildProductJsonLd(product: PublicProductItem) {
  const { appUrl } = getPublicSiteMeta();
  const baseUrl = appUrl.replace(/\/$/, "");
  const url = `${baseUrl}/p/${product.slug}`;

  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: product.description.slice(0, 500),
    url,
    category: `${product.category.name} > ${product.type.name}`,
    image: product.previewImages.map((img) => img.url),
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: "INR",
      price: product.discountedPrice,
      availability: "https://schema.org/InStock",
    },
  };

  if (product.rating > 0) {
    schema.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: product.rating,
      bestRating: 5,
      worstRating: 1,
      ratingCount: Math.max(1, product.viewCount > 0 ? Math.min(product.viewCount, 50) : 1),
    };
  }

  return schema;
}

export function safeJsonLdStringify(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function buildBreadcrumbJsonLd(
  items: Array<{ name: string; path: string }>
) {
  const { appUrl } = getPublicSiteMeta();
  const baseUrl = appUrl.replace(/\/$/, "");

  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: `${baseUrl}${item.path}`,
    })),
  };
}
