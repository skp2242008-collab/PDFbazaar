import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db/mongoose";
import { requireAuth } from "@/lib/auth/admin";
import { Cart } from "@/lib/models/Cart";
import { Product } from "@/lib/models/Product";
import { getProductsByIds } from "@/lib/queries/catalog";
import { cartMergeSchema } from "@/lib/validators";
import { jsonError } from "@/lib/errors";

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    const body = await req.json();
    const { productIds } = cartMergeSchema.parse(body);

    await connectDB();

    if (productIds.length > 0) {
      const activeProducts = await Product.find({
        _id: { $in: productIds },
        isActive: true,
      })
        .select("_id")
        .lean();

      const activeIds = activeProducts.map((p) => p._id);
      if (activeIds.length > 0) {
        await Cart.findOneAndUpdate(
          { userId: user.userId },
          { $addToSet: { items: { $each: activeIds } } },
          { upsert: true, new: true }
        );
      }
    }

    const cart = await Cart.findOne({ userId: user.userId }).lean();
    const items = cart?.items?.length
      ? await getProductsByIds(cart.items.map((id) => String(id)))
      : [];

    return NextResponse.json({ items });
  } catch (err) {
    return jsonError(err);
  }
}
