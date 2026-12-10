import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db/mongoose";
import { requireAdmin } from "@/lib/auth/admin";
import { Category } from "@/lib/models/Category";
import { Type } from "@/lib/models/Type";
import { Product } from "@/lib/models/Product";
import { categoryUpdateSchema, objectIdSchema } from "@/lib/validators";
import { slugify } from "@/lib/utils";
import { invalidateCatalogCache } from "@/lib/cache";
import { AppError, jsonError } from "@/lib/errors";

const deleteCategorySchema = z
  .object({
    reassignToTypeId: objectIdSchema.optional(),
  })
  .optional();

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    objectIdSchema.parse(id);

    const body = await req.json();
    const data = categoryUpdateSchema.parse(body);

    await connectDB();

    const category = await Category.findById(id);
    if (!category) {
      throw new AppError("Category not found", 404, "NOT_FOUND");
    }

    if (data.slug || data.name) {
      const nextSlug = slugify(data.slug || data.name || category.slug);
      if (!nextSlug) throw new AppError("Invalid slug", 400);
      const conflict = await Category.exists({
        slug: nextSlug,
        _id: { $ne: id },
      });
      if (conflict) {
        throw new AppError(
          `Category slug "${nextSlug}" is already in use`,
          409,
          "DUPLICATE_SLUG"
        );
      }
      if (data.slug) category.slug = nextSlug;
    }

    if (data.name !== undefined) category.name = data.name;
    if (data.icon !== undefined) category.icon = data.icon;
    if (data.description !== undefined) category.description = data.description;
    if (data.order !== undefined) category.order = data.order;
    if (data.isActive !== undefined) category.isActive = data.isActive;

    await category.save();
    invalidateCatalogCache();
    return NextResponse.json({ category });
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

    let bodyRaw: unknown = undefined;
    try {
      const text = await req.text();
      if (text) bodyRaw = JSON.parse(text);
    } catch {
      bodyRaw = undefined;
    }
    const body = deleteCategorySchema.parse(bodyRaw);

    await connectDB();

    const category = await Category.findById(id);
    if (!category) {
      throw new AppError("Category not found", 404, "NOT_FOUND");
    }

    const productCount = await Product.countDocuments({ categoryId: id });
    if (productCount > 0) {
      if (!body?.reassignToTypeId) {
        return NextResponse.json(
          {
            error: `Cannot delete category "${category.name}" while ${productCount} product(s) use it. Reassign those products to a type in another category first.`,
            code: "CATEGORY_IN_USE",
            requiresReassign: true,
            productCount,
          },
          { status: 409 }
        );
      }

      const targetType = await Type.findById(body.reassignToTypeId);
      if (!targetType) {
        throw new AppError("Target reassignment type not found", 404);
      }
      if (String(targetType.categoryId) === id) {
        throw new AppError(
          "Reassignment target type must belong to a different category",
          400
        );
      }

      await Product.updateMany(
        { categoryId: id },
        {
          $set: {
            categoryId: targetType.categoryId,
            typeId: targetType._id,
          },
        }
      );
    }

    await Type.deleteMany({ categoryId: id });
    await Category.deleteOne({ _id: id });
    invalidateCatalogCache();

    return NextResponse.json({
      ok: true,
      reassignedProducts: productCount,
    });
  } catch (err) {
    return jsonError(err);
  }
}
