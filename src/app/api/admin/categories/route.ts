import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db/mongoose";
import { requireAdmin } from "@/lib/auth/admin";
import { Category } from "@/lib/models/Category";
import { Type } from "@/lib/models/Type";
import { Product } from "@/lib/models/Product";
import { categoryCreateSchema } from "@/lib/validators";
import { slugify } from "@/lib/utils";
import { invalidateCatalogCache } from "@/lib/cache";
import { AppError, jsonError } from "@/lib/errors";

export async function GET() {
  try {
    await requireAdmin();
    await connectDB();

    const [categories, types, prodByCat, prodByType] = await Promise.all([
      Category.find().sort({ order: 1, name: 1 }).lean(),
      Type.find().sort({ order: 1, name: 1 }).lean(),
      Product.aggregate<{ _id: string; count: number }>([
        { $group: { _id: "$categoryId", count: { $sum: 1 } } },
      ]),
      Product.aggregate<{ _id: string; count: number }>([
        { $group: { _id: "$typeId", count: { $sum: 1 } } },
      ]),
    ]);

    const catCountMap = new Map(
      prodByCat.map((item) => [String(item._id), item.count])
    );
    const typeCountMap = new Map(
      prodByType.map((item) => [String(item._id), item.count])
    );

    const typesByCat = new Map<string, Array<Record<string, unknown>>>();
    for (const t of types) {
      const catId = String(t.categoryId);
      const list = typesByCat.get(catId) ?? [];
      list.push({
        _id: String(t._id),
        name: t.name,
        slug: t.slug,
        categoryId: catId,
        order: t.order ?? 0,
        isActive: t.isActive,
        productCount: typeCountMap.get(String(t._id)) ?? 0,
      });
      typesByCat.set(catId, list);
    }

    return NextResponse.json({
      categories: categories.map((c) => ({
        _id: String(c._id),
        name: c.name,
        slug: c.slug,
        icon: c.icon,
        description: c.description || "",
        order: c.order ?? 0,
        isActive: c.isActive,
        productCount: catCountMap.get(String(c._id)) ?? 0,
        types: typesByCat.get(String(c._id)) ?? [],
      })),
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
    const body = await req.json();
    const data = categoryCreateSchema.parse(body);

    await connectDB();

    const slug = slugify(data.slug || data.name);
    if (!slug) {
      throw new AppError("Category slug cannot be empty", 400);
    }

    const exists = await Category.exists({ slug });
    if (exists) {
      throw new AppError(
        `A category with slug "${slug}" already exists`,
        409,
        "DUPLICATE_SLUG"
      );
    }

    const created = await Category.create({
      name: data.name,
      slug,
      icon: data.icon,
      description: data.description,
      order: data.order,
      isActive: data.isActive,
    });

    invalidateCatalogCache();
    return NextResponse.json({ category: created }, { status: 201 });
  } catch (err) {
    return jsonError(err);
  }
}
