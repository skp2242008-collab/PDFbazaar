import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db/mongoose";
import { requireAuth } from "@/lib/auth/admin";
import { Order } from "@/lib/models/Order";
import { ProductFile } from "@/lib/models/ProductFile";
import { jsonError } from "@/lib/errors";

export async function GET() {
  try {
    const user = await requireAuth();
    await connectDB();

    const orders = await Order.find({
      $or: [
        { userId: user.userId },
        { email: user.email.toLowerCase() },
      ],
    })
      .sort({ createdAt: -1 })
      .lean();

    // Collect productIds from successful orders to list downloadable files
    const paidProductIds = new Set<string>();
    for (const o of orders) {
      if (o.status === "successful") {
        for (const item of o.items) {
          paidProductIds.add(String(item.productId));
        }
      }
    }

    const files =
      paidProductIds.size > 0
        ? await ProductFile.find({
            productId: { $in: Array.from(paidProductIds) },
          })
            .select("_id productId fileName mimeType size")
            .lean()
        : [];

    const filesByProduct = new Map<
      string,
      Array<{ _id: string; fileName: string; mimeType: string; size: number }>
    >();
    for (const f of files) {
      const key = String(f.productId);
      const list = filesByProduct.get(key) ?? [];
      list.push({
        _id: String(f._id),
        fileName: f.fileName,
        mimeType: f.mimeType,
        size: f.size,
      });
      filesByProduct.set(key, list);
    }

    return NextResponse.json({
      orders: orders.map((o) => ({
        _id: String(o._id),
        orderId: o.orderId,
        email: o.email,
        totalAmount: o.totalAmount,
        currency: o.currency,
        status: o.status,
        gateway: o.gateway,
        createdAt: o.createdAt,
        items: o.items.map((item) => {
          const pid = String(item.productId);
          return {
            productId: pid,
            title: item.title,
            slug: item.slug,
            categoryName: item.categoryName,
            typeName: item.typeName,
            price: item.price,
            discountPercent: item.discountPercent,
            finalPrice: item.finalPrice,
            fileNames: item.fileNames,
            files:
              o.status === "successful"
                ? filesByProduct.get(pid) ?? []
                : [],
          };
        }),
      })),
    });
  } catch (err) {
    return jsonError(err);
  }
}
