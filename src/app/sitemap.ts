import type { MetadataRoute } from "next";
import { getPublicSiteMeta } from "@/lib/env";
import { connectDB } from "@/lib/db/mongoose";
import { Category } from "@/lib/models/Category";
import { Type } from "@/lib/models/Type";
import { Product } from "@/lib/models/Product";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { appUrl } = getPublicSiteMeta();
  const baseUrl = appUrl.replace(/\/$/, "");

  const entries: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1,
    },
  ];

  try {
    await connectDB();

    const [categories, types, products] = await Promise.all([
      Category.find({ isActive: true }).select("slug updatedAt").lean(),
      Type.find({ isActive: true }).select("slug categoryId updatedAt").lean(),
      Product.find({ isActive: true }).select("slug updatedAt").lean(),
    ]);

    const catSlugById = new Map(
      categories.map((c) => [String(c._id), String(c.slug)])
    );

    for (const cat of categories) {
      entries.push({
        url: `${baseUrl}/${cat.slug}`,
        lastModified: cat.updatedAt || new Date(),
        changeFrequency: "weekly",
        priority: 0.9,
      });
    }

    for (const t of types) {
      const catSlug = catSlugById.get(String(t.categoryId));
      if (!catSlug) continue;
      entries.push({
        url: `${baseUrl}/${catSlug}/${t.slug}`,
        lastModified: t.updatedAt || new Date(),
        changeFrequency: "weekly",
        priority: 0.8,
      });
    }

    for (const p of products) {
      entries.push({
        url: `${baseUrl}/p/${p.slug}`,
        lastModified: p.updatedAt || new Date(),
        changeFrequency: "weekly",
        priority: 0.85,
      });
    }
  } catch (err) {
    console.warn("[Sitemap Warning] Could not query MongoDB:", err);
  }

  return entries;
}
