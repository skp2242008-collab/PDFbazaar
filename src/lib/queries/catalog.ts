import { connectDB } from "@/lib/db/mongoose";
import { Category } from "@/lib/models/Category";
import { Type } from "@/lib/models/Type";
import { Product } from "@/lib/models/Product";
import { ProductFile } from "@/lib/models/ProductFile";
import { withCatalogCache } from "@/lib/cache";
import { computeDiscountedPrice, getFileExtension } from "@/lib/utils";
import mongoose from "mongoose";

export interface PublicTypeItem {
  _id: string;
  name: string;
  slug: string;
  order: number;
}

export interface PublicCategoryItem {
  _id: string;
  name: string;
  slug: string;
  icon: string;
  description: string;
  order: number;
  productCount: number;
  types: PublicTypeItem[];
}

export interface PublicProductItem {
  _id: string;
  title: string;
  slug: string;
  description: string;
  price: number;
  discountPercent: number;
  discountedPrice: number;
  rating: number;
  viewCount: number;
  previewImages: Array<{ publicId: string; url: string; alt: string }>;
  category: { _id: string; name: string; slug: string; icon: string };
  type: { _id: string; name: string; slug: string };
  fileCount: number;
  fileFormats: string[];
  createdAt: string;
}

export async function getActiveCategoriesWithTypes(): Promise<
  PublicCategoryItem[]
> {
  return withCatalogCache("categories:all", 60_000, async () => {
    await connectDB();

    const [categories, types, counts] = await Promise.all([
      Category.find({ isActive: true })
        .sort({ order: 1, name: 1 })
        .select("_id name slug icon description order")
        .lean(),
      Type.find({ isActive: true })
        .sort({ order: 1, name: 1 })
        .select("_id name slug categoryId order")
        .lean(),
      Product.aggregate<{ _id: mongoose.Types.ObjectId; count: number }>([
        { $match: { isActive: true } },
        { $group: { _id: "$categoryId", count: { $sum: 1 } } },
      ]),
    ]);

    const countMap = new Map(counts.map((c) => [String(c._id), c.count]));
    const typeMap = new Map<string, PublicTypeItem[]>();

    for (const t of types) {
      const key = String(t.categoryId);
      const list = typeMap.get(key) ?? [];
      list.push({
        _id: String(t._id),
        name: t.name,
        slug: t.slug,
        order: t.order ?? 0,
      });
      typeMap.set(key, list);
    }

    return categories.map((cat) => ({
      _id: String(cat._id),
      name: cat.name,
      slug: cat.slug,
      icon: cat.icon,
      description: cat.description || "",
      order: cat.order ?? 0,
      productCount: countMap.get(String(cat._id)) ?? 0,
      types: typeMap.get(String(cat._id)) ?? [],
    }));
  });
}

function buildFileSummaryMap(
  files: Array<{ productId: unknown; fileName: string }>
) {
  const summaryMap = new Map<
    string,
    { count: number; formats: Set<string> }
  >();
  for (const f of files) {
    const key = String(f.productId);
    const entry = summaryMap.get(key) ?? { count: 0, formats: new Set() };
    entry.count += 1;
    const ext = getFileExtension(f.fileName).toUpperCase();
    if (ext) entry.formats.add(ext);
    summaryMap.set(key, entry);
  }
  return summaryMap;
}

function mapProductsWithSummaries(
  products: Array<Record<string, unknown>>,
  summaryMap: Map<string, { count: number; formats: Set<string> }>
): PublicProductItem[] {
  return products.map((p) => {
    const idStr = String(p._id);
    const summary = summaryMap.get(idStr);
    const cat = p.categoryId as {
      _id: unknown;
      name: string;
      slug: string;
      icon?: string;
    };
    const typ = p.typeId as { _id: unknown; name: string; slug: string };
    const price = Number(p.price) || 0;
    const discountPercent = Number(p.discountPercent) || 0;

    return {
      _id: idStr,
      title: String(p.title),
      slug: String(p.slug),
      description: String(p.description),
      price,
      discountPercent,
      discountedPrice: computeDiscountedPrice(price, discountPercent),
      rating: Number(p.rating) || 0,
      viewCount: Number(p.viewCount) || 0,
      previewImages: Array.isArray(p.previewImages)
        ? p.previewImages.map((img: Record<string, unknown>) => ({
            publicId: String(img.publicId || ""),
            url: String(img.url || ""),
            alt: String(img.alt || p.title),
          }))
        : [],
      category: {
        _id: String(cat?._id || ""),
        name: cat?.name || "",
        slug: cat?.slug || "",
        icon: cat?.icon || "FileText",
      },
      type: {
        _id: String(typ?._id || ""),
        name: typ?.name || "",
        slug: typ?.slug || "",
      },
      fileCount: summary?.count ?? 0,
      fileFormats: summary ? Array.from(summary.formats) : [],
      createdAt:
        p.createdAt instanceof Date
          ? p.createdAt.toISOString()
          : String(p.createdAt || ""),
    };
  });
}

async function attachFileSummaries(
  products: Array<Record<string, unknown>>
): Promise<PublicProductItem[]> {
  if (products.length === 0) return [];
  const productIds = products.map((p) => p._id);

  const files = await ProductFile.find({ productId: { $in: productIds } })
    .select("productId fileName")
    .lean();

  return mapProductsWithSummaries(products, buildFileSummaryMap(files));
}

export async function getPaginatedProducts(opts: {
  categorySlug?: string;
  typeSlug?: string;
  q?: string;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(1, opts.page || 1);
  const limit = Math.min(24, Math.max(1, opts.limit || 12));
  const catSlug = (opts.categorySlug || "").toLowerCase().trim();
  const typeSlug = (opts.typeSlug || "").toLowerCase().trim();
  const q = (opts.q || "").trim().slice(0, 100);

  const cacheKey = `products:list:${catSlug}:${typeSlug}:${q}:${page}:${limit}`;

  return withCatalogCache(cacheKey, 30_000, async () => {
    await connectDB();

    const filter: Record<string, unknown> = { isActive: true };

    if (catSlug) {
      const categories = await getActiveCategoriesWithTypes();
      const cat = categories.find((c) => c.slug === catSlug);
      if (!cat) {
        return {
          products: [] as PublicProductItem[],
          pagination: { page, limit, total: 0, totalPages: 1 },
        };
      }
      filter.categoryId = new mongoose.Types.ObjectId(cat._id);

      if (typeSlug && typeSlug !== "all") {
        const typ = cat.types.find((t) => t.slug === typeSlug);
        if (!typ) {
          return {
            products: [] as PublicProductItem[],
            pagination: { page, limit, total: 0, totalPages: 1 },
          };
        }
        filter.typeId = new mongoose.Types.ObjectId(typ._id);
      }
    } else if (typeSlug && typeSlug !== "all") {
      const categories = await getActiveCategoriesWithTypes();
      const matchingTypeIds: mongoose.Types.ObjectId[] = [];
      for (const cat of categories) {
        for (const t of cat.types) {
          if (t.slug === typeSlug) {
            matchingTypeIds.push(new mongoose.Types.ObjectId(t._id));
          }
        }
      }
      if (matchingTypeIds.length === 0) {
        return {
          products: [] as PublicProductItem[],
          pagination: { page, limit, total: 0, totalPages: 1 },
        };
      }
      filter.typeId = { $in: matchingTypeIds };
    }

    if (q) {
      const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { title: { $regex: escaped, $options: "i" } },
        { description: { $regex: escaped, $options: "i" } },
      ];
    }

    const skip = (page - 1) * limit;
    const [docs, total] = await Promise.all([
      Product.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .select(
          "title slug description price discountPercent rating viewCount previewImages categoryId typeId createdAt"
        )
        .populate("categoryId", "name slug icon")
        .populate("typeId", "name slug")
        .lean(),
      Product.countDocuments(filter),
    ]);

    const products = await attachFileSummaries(
      docs as unknown as Array<Record<string, unknown>>
    );

    return {
      products,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  });
}

export async function getProductBySlug(
  slug: string
): Promise<PublicProductItem | null> {
  const normalized = slug.toLowerCase();
  return withCatalogCache(`products:slug:${normalized}`, 30_000, async () => {
    await connectDB();

    const doc = await Product.findOne({
      slug: normalized,
      isActive: true,
    })
      .select(
        "title slug description price discountPercent rating viewCount previewImages categoryId typeId createdAt"
      )
      .populate("categoryId", "name slug icon")
      .populate("typeId", "name slug")
      .lean();

    if (!doc) return null;
    const [item] = await attachFileSummaries([
      doc as unknown as Record<string, unknown>,
    ]);
    return item ?? null;
  });
}

export async function getProductsByIds(
  ids: string[]
): Promise<PublicProductItem[]> {
  if (ids.length === 0) return [];
  await connectDB();

  const validIds = ids
    .filter((id) => mongoose.isValidObjectId(id))
    .map((id) => new mongoose.Types.ObjectId(id));
  if (validIds.length === 0) return [];

  const [docs, files] = await Promise.all([
    Product.find({
      _id: { $in: validIds },
      isActive: true,
    })
      .select(
        "title slug description price discountPercent rating viewCount previewImages categoryId typeId createdAt"
      )
      .populate("categoryId", "name slug icon")
      .populate("typeId", "name slug")
      .lean(),
    ProductFile.find({ productId: { $in: validIds } })
      .select("productId fileName")
      .lean(),
  ]);

  return mapProductsWithSummaries(
    docs as unknown as Array<Record<string, unknown>>,
    buildFileSummaryMap(files)
  );
}
