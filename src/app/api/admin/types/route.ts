import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db/mongoose";
import { requireAdmin } from "@/lib/auth/admin";
import { Category } from "@/lib/models/Category";
import { Type } from "@/lib/models/Type";
import { objectIdSchema, typeCreateSchema } from "@/lib/validators";
import { slugify } from "@/lib/utils";
import { invalidateCatalogCache } from "@/lib/cache";
import { AppError, jsonError } from "@/lib/errors";

export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
    await connectDB();

    const categoryId = req.nextUrl.searchParams.get("categoryId");
    if (categoryId) objectIdSchema.parse(categoryId);
    const filter = categoryId ? { categoryId } : {};
    const types = await Type.find(filter).sort({ order: 1, name: 1 }).lean();

    return NextResponse.json({ types });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
    const body = await req.json();
    const data = typeCreateSchema.parse(body);

    await connectDB();

    const categoryExists = await Category.exists({ _id: data.categoryId });
    if (!categoryExists) {
      throw new AppError("Parent category not found", 404, "NOT_FOUND");
    }

    const slug = slugify(data.slug || data.name);
    if (!slug || slug === "all") {
      throw new AppError(
        'Invalid type slug ("all" is reserved for filtering)',
        400
      );
    }

    const exists = await Type.exists({ categoryId: data.categoryId, slug });
    if (exists) {
      throw new AppError(
        `A type with slug "${slug}" already exists in this category`,
        409,
        "DUPLICATE_SLUG"
      );
    }

    const created = await Type.create({
      name: data.name,
      slug,
      categoryId: data.categoryId,
      order: data.order,
      isActive: data.isActive,
    });

    invalidateCatalogCache();
    return NextResponse.json({ type: created }, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}
