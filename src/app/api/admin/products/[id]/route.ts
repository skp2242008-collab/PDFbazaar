import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db/mongoose";
import { requireAdmin } from "@/lib/auth/admin";
import { Category } from "@/lib/models/Category";
import { Type } from "@/lib/models/Type";
import { Product } from "@/lib/models/Product";
import { ProductFile } from "@/lib/models/ProductFile";
import { Cart } from "@/lib/models/Cart";
import { Order } from "@/lib/models/Order";
import { objectIdSchema, productUpdateSchema } from "@/lib/validators";
import { getStorageProvider } from "@/lib/storage";
import { slugify } from "@/lib/utils";
import { invalidateCatalogCache } from "@/lib/cache";
import { getEnv } from "@/lib/env";
import { AppError, jsonError } from "@/lib/errors";

const attachedFileSchema = z.object({
  _id: objectIdSchema.optional(),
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

const updateWithFilesSchema = productUpdateSchema.extend({
  files: z.array(attachedFileSchema).optional(),
  removedFileIds: z.array(objectIdSchema).optional(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    objectIdSchema.parse(id);

    await connectDB();

    const product = await Product.findById(id).lean();
    if (!product) {
      throw new AppError("Product not found", 404, "NOT_FOUND");
    }

    const files = await ProductFile.find({ productId: id }).lean();
    return NextResponse.json({ product, files });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    objectIdSchema.parse(id);

    const body = await req.json();
    const data = updateWithFilesSchema.parse(body);

    const { MAX_PREVIEW_IMAGES } = getEnv();
    if (
      data.previewImages &&
      data.previewImages.length > MAX_PREVIEW_IMAGES
    ) {
      throw new AppError(
        `Maximum ${MAX_PREVIEW_IMAGES} preview images allowed`,
        400
      );
    }

    await connectDB();

    const product = await Product.findById(id);
    if (!product) {
      throw new AppError("Product not found", 404, "NOT_FOUND");
    }

    const nextCategoryId = data.categoryId ?? String(product.categoryId);
    const nextTypeId = data.typeId ?? String(product.typeId);

    if (data.categoryId || data.typeId) {
      const [category, typeDoc] = await Promise.all([
        Category.findById(nextCategoryId).lean(),
        Type.findById(nextTypeId).lean(),
      ]);
      if (!category) throw new AppError("Category not found", 404);
      if (!typeDoc || String(typeDoc.categoryId) !== String(category._id)) {
        throw new AppError(
          "Type does not belong to the selected category",
          400
        );
      }
    }

    if (data.slug) {
      const nextSlug = slugify(data.slug);
      if (!nextSlug) throw new AppError("Invalid slug", 400);
      const conflict = await Product.exists({
        slug: nextSlug,
        _id: { $ne: id },
      });
      if (conflict) {
        throw new AppError(`Slug "${nextSlug}" is already in use`, 409);
      }
      product.slug = nextSlug;
    }

    // Delete any preview images that were removed
    if (data.previewImages) {
      const nextIds = new Set(data.previewImages.map((img) => img.publicId));
      const removedImages = product.previewImages.filter(
        (img: { publicId: string }) => !nextIds.has(img.publicId)
      );
      if (removedImages.length > 0) {
        const storage = getStorageProvider();
        await Promise.allSettled(
          removedImages.map((img: { publicId: string }) =>
            storage.delete({
              storageKey: img.publicId,
              resourceType: "image",
              deliveryType: "upload",
            })
          )
        );
      }
      product.previewImages = data.previewImages as typeof product.previewImages;
    }

    if (data.title !== undefined) product.title = data.title;
    if (data.description !== undefined) product.description = data.description;
    if (data.categoryId !== undefined) {
      product.categoryId = data.categoryId as unknown as typeof product.categoryId;
    }
    if (data.typeId !== undefined) {
      product.typeId = data.typeId as unknown as typeof product.typeId;
    }
    if (data.price !== undefined) product.price = data.price;
    if (data.discountPercent !== undefined) {
      product.discountPercent = data.discountPercent;
    }
    if (data.rating !== undefined) product.rating = data.rating;
    if (data.isActive !== undefined) product.isActive = data.isActive;

    // Handle removed files
    if (data.removedFileIds && data.removedFileIds.length > 0) {
      const filesToDelete = await ProductFile.find({
        _id: { $in: data.removedFileIds },
        productId: id,
      }).lean();

      const storage = getStorageProvider();
      await Promise.allSettled(
        filesToDelete.map((f) =>
          storage.delete({
            storageKey: f.storageKey,
            resourceType: f.resourceType,
            deliveryType: f.deliveryType,
          })
        )
      );

      await ProductFile.deleteMany({
        _id: { $in: data.removedFileIds },
        productId: id,
      });
    }

    // Handle newly added files (items without _id)
    if (data.files && data.files.length > 0) {
      const newFiles = data.files.filter((f) => !f._id);
      if (newFiles.length > 0) {
        await ProductFile.insertMany(
          newFiles.map((f) => ({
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
      }
    }

    const remainingFilesCount = await ProductFile.countDocuments({
      productId: id,
    });
    if (remainingFilesCount === 0 && product.isActive) {
      throw new AppError(
        "An active product must have at least one downloadable file",
        400
      );
    }

    await product.save();
    invalidateCatalogCache();
    const files = await ProductFile.find({ productId: id }).lean();

    return NextResponse.json({ product, files });
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    objectIdSchema.parse(id);
    const force = req.nextUrl.searchParams.get("force") === "true";

    await connectDB();

    const product = await Product.findById(id);
    if (!product) {
      throw new AppError("Product not found", 404, "NOT_FOUND");
    }

    const paidOrderCount = await Order.countDocuments({
      status: "successful",
      "items.productId": product._id,
    });

    if (paidOrderCount > 0 && !force) {
      return NextResponse.json(
        {
          error: `This product appears in ${paidOrderCount} paid order(s). Deactivate it instead so buyers keep access, or force delete.`,
          code: "PRODUCT_HAS_ORDERS",
          requiresForce: true,
          paidOrderCount,
        },
        { status: 409 }
      );
    }

    const files = await ProductFile.find({ productId: id }).lean();
    const storage = getStorageProvider();

    await Promise.allSettled([
      ...product.previewImages.map((img: { publicId: string }) =>
        storage.delete({
          storageKey: img.publicId,
          resourceType: "image",
          deliveryType: "upload",
        })
      ),
      ...files.map((f) =>
        storage.delete({
          storageKey: f.storageKey,
          resourceType: f.resourceType,
          deliveryType: f.deliveryType,
        })
      ),
    ]);

    await Promise.all([
      ProductFile.deleteMany({ productId: id }),
      Cart.updateMany({ items: product._id }, { $pull: { items: product._id } }),
      Product.deleteOne({ _id: id }),
    ]);

    invalidateCatalogCache();
    return NextResponse.json({ ok: true });
  } catch (err) {
    return jsonError(err);
  }
}
