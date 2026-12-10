import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db/mongoose";
import { Order } from "@/lib/models/Order";
import { ProductFile } from "@/lib/models/ProductFile";
import { verifyGuestAccessToken } from "@/lib/downloads/tokens";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { jsonError } from "@/lib/errors";

export async function GET(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`guest_order:${ip}`, 30, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { valid: false, expired: false, error: "Too many requests" },
        { status: 429 }
      );
    }
    const token = req.nextUrl.searchParams.get("token") || "";
    if (!token) {
      return NextResponse.json(
        { valid: false, expired: false, error: "Missing access token" },
        { status: 400 }
      );
    }

    const verified = await verifyGuestAccessToken(token);
    if (!verified.valid) {
      return NextResponse.json(
        {
          valid: false,
          expired: verified.expired,
          error: verified.expired
            ? "This download link has expired"
            : "This download link is invalid",
        },
        { status: 401 }
      );
    }

    await connectDB();

    const order = await Order.findOne({
      orderId: verified.orderId,
      email: verified.email.toLowerCase(),
      status: "successful",
    }).lean();

    if (!order) {
      return NextResponse.json(
        {
          valid: false,
          expired: false,
          error: "No paid order found for this access link",
        },
        { status: 404 }
      );
    }

    const productIds = order.items.map((item: { productId: unknown }) =>
      String(item.productId)
    );
    const files = await ProductFile.find({ productId: { $in: productIds } })
      .select("_id productId fileName mimeType size")
      .lean();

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
      valid: true,
      order: {
        orderId: order.orderId,
        email: order.email,
        totalAmount: order.totalAmount,
        currency: order.currency,
        status: order.status,
        createdAt: order.createdAt,
        items: order.items.map((item) => {
          const pid = String(item.productId);
          return {
            productId: pid,
            title: item.title,
            slug: item.slug,
            finalPrice: item.finalPrice,
            files: filesByProduct.get(pid) ?? [],
          };
        }),
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}
