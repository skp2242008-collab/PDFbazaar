import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db/mongoose";
import { requireAdmin } from "@/lib/auth/admin";
import { Category } from "@/lib/models/Category";
import { Type } from "@/lib/models/Type";
import { Product } from "@/lib/models/Product";
import {
  objectIdSchema,
  reassignDeleteSchema,
  typeUpdateSchema,
} from "@/lib/validators";
import { slugify } from "@/lib/utils";
import { invalidateCatalogCache } from "@/lib/cache";
import { AppError, jsonError } from "@/lib/errors";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    objectIdSchema.parse(id);

    const body = await req.json();
    const data = typeUpdateSchema.parse(body);

    await connectDB();

    const typeDoc = await Type.findById(id);
    if (!typeDoc) {
      throw new AppError("Type not found", 404, "NOT_FOUND");
    }

    const nextCategoryId = data.categoryId ?? String(typeDoc.categoryId);
    if (data.categoryId) {
      const catExists = await Category.exists({ _id: data.categoryId });
      if (!catExists) {
        throw new AppError("Target category not found", 404, "NOT_FOUND");
      }
    }

    const nextSlug = data.slug
      ? slugify(data.slug)
      : data.name && !data.slug
        ? typeDoc.slug
        : typeDoc.slug;

    if (nextSlug === "all" || !nextSlug) {
      throw new AppError(
        'Invalid type slug ("all" is reserved)',
        400
      );
    }

    const conflict = await Type.exists({
      categoryId: nextCategoryId,
      slug: nextSlug,
      _id: { $ne: id },
    });
    if (conflict) {
      throw new AppError(
        `Type slug "${nextSlug}" already exists in the selected category`,
        409,
        "DUPLICATE_SLUG"
      );
    }

    if (data.name !== undefined) typeDoc.name = data.name;
    if (data.slug !== undefined) typeDoc.slug = nextSlug;
    if (data.categoryId !== undefined) {
      typeDoc.categoryId = data.categoryId as unknown as typeof typeDoc.categoryId;
      // Keep any products referencing this type consistent with its new category
      await Product.updateMany(
        { typeId: id },
        { $set: { categoryId: data.categoryId } }
      );
    }
    if (data.order !== undefined) typeDoc.order = data.order;
    if (data.isActive !== undefined) typeDoc.isActive = data.isActive;

    await typeDoc.save();
    invalidateCatalogCache();
    return NextResponse.json({ type: typeDoc });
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
    const body = reassignDeleteSchema.optional().parse(bodyRaw);

    await connectDB();

    const typeDoc = await Type.findById(id);
    if (!typeDoc) {
      throw new AppError("Type not found", 404, "NOT_FOUND");
    }

    const productCount = await Product.countDocuments({ typeId: id });
    if (productCount > 0) {
      if (!body?.reassignToId) {
        return NextResponse.json(
          {
            error: `Cannot delete type "${typeDoc.name}" because ${productCount} product(s) use it. Reassign those products to another type first.`,
            code: "TYPE_IN_USE",
            requiresReassign: true,
            productCount,
          },
          { status: 409 }
        );
      }

      if (body.reassignToId === id) {
        throw new AppError("Cannot reassign products to the same type", 400);
      }

      const targetType = await Type.findById(body.reassignToId);
      if (!targetType) {
        throw new AppError("Target reassignment type not found", 404);
      }

      await Product.updateMany(
        { typeId: id },
        {
          $set: {
            typeId: targetType._id,
            categoryId: targetType.categoryId,
          },
        }
      );
    }

    await Type.deleteOne({ _id: id });
    invalidateCatalogCache();
    return NextResponse.json({
      ok: true,
      reassignedProducts: productCount,
    });
  } catch (err) {
    return jsonError(err);
  }
}
