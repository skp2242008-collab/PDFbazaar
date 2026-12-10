import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db/mongoose";
import { requireAdmin } from "@/lib/auth/admin";
import { Category } from "@/lib/models/Category";
import { Type } from "@/lib/models/Type";
import { Product } from "@/lib/models/Product";
import { ProductFile } from "@/lib/models/ProductFile";
import { objectIdSchema, productCreateSchema } from "@/lib/validators";
import { slugify } from "@/lib/utils";
import { invalidateCatalogCache } from "@/lib/cache";
import { getEnv } from "@/lib/env";
import { AppError, jsonError } from "@/lib/errors";

const attachedFileSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.string().trim().min(1).max(160),
  size: z.coerce.number().int().positive(),
  storageProvider: z.string().trim().min(1).default("CLOUDINARY"),
  storageKey: z.string().trim().min(1),
  resourceType: z.enum(["image", "raw"]).default("raw"),
  deliveryType: z
    .enum(["upload", "private", "authenticated"])
    .default("private"),
});

const createWithFilesSchema = productCreateSchema.extend({
  files: z
    .array(attachedFileSchema)
    .min(1, "At least one downloadable content file is required"),
});

export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
    await connectDB();

    const sp = req.nextUrl.searchParams;
    const page = Math.max(1, Number(sp.get("page") || "1") || 1);
    const limit = Math.min(50, Math.max(1, Number(sp.get("limit") || "15") || 15));
    const q = (sp.get("q") || "").trim().slice(0, 100);
    const categoryId = (sp.get("categoryId") || "").trim();
    const typeId = (sp.get("typeId") || "").trim();
    const status = (sp.get("status") || "all").trim();

    const filter: Record<string, unknown> = {};
    if (categoryId) {
      objectIdSchema.parse(categoryId);
      filter.categoryId = categoryId;
    }
    if (typeId) {
      objectIdSchema.parse(typeId);
      filter.typeId = typeId;
    }
    if (status === "active") filter.isActive = true;
    if (status === "inactive") filter.isActive = false;
    if (q) {
      filter.title = { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
    }

    const skip = (page - 1) * limit;

    const [products, total] = await Promise.all([
      Product.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("categoryId", "name slug")
        .populate("typeId", "name slug")
        .lean(),
      Product.countDocuments(filter),
    ]);

    const productIds = products.map((p) => p._id);
    const fileCounts = await ProductFile.aggregate<{
      _id: string;
      count: number;
    }>([
      { $match: { productId: { $in: productIds } } },
      { $group: { _id: "$productId", count: { $sum: 1 } } },
    ]);
    const fileCountMap = new Map(
      fileCounts.map((f) => [String(f._id), f.count])
    );

    return NextResponse.json({
      products: products.map((p) => ({
        ...p,
        _id: String(p._id),
        fileCount: fileCountMap.get(String(p._id)) ?? 0,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
    const body = await req.json();
    const data = createWithFilesSchema.parse(body);

    const { MAX_PREVIEW_IMAGES } = getEnv();
    if (data.previewImages.length > MAX_PREVIEW_IMAGES) {
      throw new AppError(
        `Maximum ${MAX_PREVIEW_IMAGES} preview images allowed per product`,
        400
      );
    }

    await connectDB();

    const [category, typeDoc] = await Promise.all([
      Category.findById(data.categoryId).lean(),
      Type.findById(data.typeId).lean(),
    ]);

    if (!category) {
      throw new AppError("Selected category not found", 404);
    }
    if (!typeDoc || String(typeDoc.categoryId) !== String(category._id)) {
      throw new AppError(
        "Selected type does not belong to the selected category",
        400
      );
    }

    const baseSlug = slugify(data.slug || data.title);
    if (!baseSlug) {
      throw new AppError("Product slug cannot be empty", 400);
    }

    let finalSlug = baseSlug;
    if (await Product.exists({ slug: finalSlug })) {
      if (data.slug) {
        throw new AppError(
          `Product slug "${finalSlug}" is already in use`,
          409,
          "DUPLICATE_SLUG"
        );
      }
      finalSlug = `${baseSlug}-${Date.now().toString(36).slice(-5)}`;
    }

    const product = await Product.create({
      title: data.title,
      slug: finalSlug,
      description: data.description,
      categoryId: data.categoryId,
      typeId: data.typeId,
      price: data.price,
      discountPercent: data.discountPercent,
      rating: data.rating,
      previewImages: data.previewImages,
      isActive: data.isActive,
    });

    const createdFiles = await ProductFile.insertMany(
      data.files.map((f) => ({
        productId: product._id,
        fileName: f.fileName,
        mimeType: f.mimeType,
        size: f.size,
        storageProvider: f.storageProvider,
        storageKey: f.storageKey,
        resourceType: f.resourceType,
        deliveryType: f.deliveryType,
      }))
    );

    invalidateCatalogCache();
    return NextResponse.json(
      { product, files: createdFiles },
      { status: 201 }
    );
  } catch (err) {
    return jsonError(err);
  }
}
