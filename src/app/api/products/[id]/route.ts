import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db/mongoose";
import { Product } from "@/lib/models/Product";
import { getProductBySlug } from "@/lib/queries/catalog";
import { AppError, jsonError } from "@/lib/errors";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await connectDB();

    let slug = id;
    if (mongoose.isValidObjectId(id)) {
      const found = await Product.findOne({ _id: id, isActive: true })
        .select("slug")
        .lean();
      if (!found) {
        throw new AppError("Product not found", 404, "NOT_FOUND");
      }
      slug = found.slug;
    }

    const product = await getProductBySlug(slug);
    if (!product) {
      throw new AppError("Product not found", 404, "NOT_FOUND");
    }

    return NextResponse.json({ product });
  } catch (err) {
    return jsonError(err);
  }
}
