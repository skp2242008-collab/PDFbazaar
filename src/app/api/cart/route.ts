import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db/mongoose";
import { requireAuth } from "@/lib/auth/admin";
import { Cart } from "@/lib/models/Cart";
import { Product } from "@/lib/models/Product";
import { getProductsByIds } from "@/lib/queries/catalog";
import { cartMutateSchema } from "@/lib/validators";
import { AppError, jsonError } from "@/lib/errors";

async function loadUserCartProducts(userId: string) {
  const cart = await Cart.findOne({ userId }).lean();
  if (!cart || !Array.isArray(cart.items) || cart.items.length === 0) {
    return [];
  }
  const ids = cart.items.map((id) => String(id));
  return getProductsByIds(ids);
}

export async function GET() {
  try {
    const user = await requireAuth();
    await connectDB();
    const items = await loadUserCartProducts(user.userId);
    return NextResponse.json({ items });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    const body = await req.json();
    const { productId } = cartMutateSchema.parse(body);

    await connectDB();
    const exists = await Product.exists({ _id: productId, isActive: true });
    if (!exists) {
      throw new AppError("Product is unavailable", 404, "NOT_FOUND");
    }

    await Cart.findOneAndUpdate(
      { userId: user.userId },
      { $addToSet: { items: productId } },
      { upsert: true, new: true }
    );

    const items = await loadUserCartProducts(user.userId);
    return NextResponse.json({ items });
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await requireAuth();
    const productId = req.nextUrl.searchParams.get("productId");

    await connectDB();

    if (productId) {
      cartMutateSchema.parse({ productId });
      await Cart.updateOne(
        { userId: user.userId },
        { $pull: { items: productId } }
      );
    } else {
      await Cart.updateOne({ userId: user.userId }, { $set: { items: [] } });
    }

    const items = await loadUserCartProducts(user.userId);
    return NextResponse.json({ items });
  } catch (err) {
    return jsonError(err);
  }
}
