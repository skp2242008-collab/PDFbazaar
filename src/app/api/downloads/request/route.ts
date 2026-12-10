import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db/mongoose";
import { getSessionUser } from "@/lib/auth/session";
import { Order } from "@/lib/models/Order";
import { ProductFile } from "@/lib/models/ProductFile";
import {
  signFileDownloadToken,
  verifyGuestAccessToken,
} from "@/lib/downloads/tokens";
import { objectIdSchema } from "@/lib/validators";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { AppError, jsonError } from "@/lib/errors";

const requestSchema = z.object({
  orderId: z.string().trim().min(4),
  productId: objectIdSchema,
  fileId: objectIdSchema,
  guestToken: z.string().trim().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`dl_req:${ip}`, 40, 60_000);
    if (!rl.allowed) {
      throw new AppError("Too many download requests", 429, "RATE_LIMITED");
    }

    const body = await req.json();
    const data = requestSchema.parse(body);

    const sessionUser = await getSessionUser();
    let guestAuth: { orderId: string; email: string } | null = null;

    if (!sessionUser) {
      if (!data.guestToken) {
        throw new AppError("Authentication or guest access token required", 401);
      }
      const verified = await verifyGuestAccessToken(data.guestToken);
      if (!verified.valid) {
        throw new AppError(
          verified.expired
            ? "Access link expired. Please request a fresh link."
            : "Invalid access token",
          401
        );
      }
      guestAuth = { orderId: verified.orderId, email: verified.email };
    }

    await connectDB();

    const order = await Order.findOne({ orderId: data.orderId }).lean();
    if (!order) {
      throw new AppError("Order not found", 404);
    }

    if (order.status !== "successful") {
      throw new AppError(
        "Downloads are only available for paid orders",
        403,
        "ORDER_NOT_PAID"
      );
    }

    // Strict ownership verification
    if (sessionUser) {
      const ownsById =
        order.userId && String(order.userId) === sessionUser.userId;
      const ownsByEmail =
        order.email.toLowerCase() === sessionUser.email.toLowerCase();
      if (!ownsById && !ownsByEmail) {
        throw new AppError("You do not have access to this order", 403);
      }
    } else if (guestAuth) {
      if (
        order.orderId !== guestAuth.orderId ||
        order.email.toLowerCase() !== guestAuth.email.toLowerCase()
      ) {
        throw new AppError("Token does not match this order", 403);
      }
    }

    // Verify requested productId is part of this paid order
    const hasProduct = order.items.some(
      (item: { productId: unknown }) =>
        String(item.productId) === data.productId
    );
    if (!hasProduct) {
      throw new AppError("Product is not part of this order", 403);
    }

    // Verify file belongs to that exact product
    const fileDoc = await ProductFile.findOne({
      _id: data.fileId,
      productId: data.productId,
    })
      .select("_id")
      .lean();
    if (!fileDoc) {
      throw new AppError("File not found for this product", 404);
    }

    const token = await signFileDownloadToken({
      orderId: order.orderId,
      productId: data.productId,
      fileId: data.fileId,
      email: order.email,
    });

    return NextResponse.json({
      downloadUrl: `/api/downloads/${encodeURIComponent(token)}`,
    });
  } catch (err) {
    return jsonError(err);
  }
}
