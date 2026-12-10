import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db/mongoose";
import { Order } from "@/lib/models/Order";
import { ProductFile } from "@/lib/models/ProductFile";
import { DownloadActivity } from "@/lib/models/DownloadActivity";
import { verifyFileDownloadToken } from "@/lib/downloads/tokens";
import { getStorageProvider } from "@/lib/storage";
import { requireDownloadEnv } from "@/lib/env";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { sanitizeFileName } from "@/lib/utils";

async function logActivity(entry: {
  orderId: string;
  productId: string;
  fileId: string;
  email: string;
  userId?: string;
  ip: string;
  userAgent: string;
  success: boolean;
  reason?: string;
}) {
  try {
    await DownloadActivity.create(entry);
  } catch (err) {
    console.error("[DownloadActivity Log Error]", err);
  }
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const ip = getClientIp(req);
  const userAgent = (req.headers.get("user-agent") || "").slice(0, 300);

  const rl = checkRateLimit(`dl_exec:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many download requests" },
      { status: 429 }
    );
  }

  const { token } = await context.params;
  const payload = await verifyFileDownloadToken(token);
  if (!payload) {
    return NextResponse.json(
      { error: "Download link is invalid or has expired" },
      { status: 401 }
    );
  }

  await connectDB();

  const order = await Order.findOne({ orderId: payload.orderId }).lean();
  if (!order) {
    await logActivity({
      ...payload,
      ip,
      userAgent,
      success: false,
      reason: "order_not_found",
    });
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  if (
    order.status !== "successful" ||
    order.email.toLowerCase() !== payload.email.toLowerCase()
  ) {
    await logActivity({
      ...payload,
      userId: order.userId ? String(order.userId) : undefined,
      ip,
      userAgent,
      success: false,
      reason: "order_not_paid_or_mismatch",
    });
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const hasProduct = order.items.some(
    (item: { productId: unknown }) =>
      String(item.productId) === payload.productId
  );
  if (!hasProduct) {
    await logActivity({
      ...payload,
      userId: order.userId ? String(order.userId) : undefined,
      ip,
      userAgent,
      success: false,
      reason: "product_not_in_order",
    });
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const fileDoc = await ProductFile.findOne({
    _id: payload.fileId,
    productId: payload.productId,
  }).lean();

  if (!fileDoc) {
    await logActivity({
      ...payload,
      userId: order.userId ? String(order.userId) : undefined,
      ip,
      userAgent,
      success: false,
      reason: "file_not_found",
    });
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  try {
    const { DOWNLOAD_LINK_EXPIRES_MINUTES } = requireDownloadEnv();
    const storage = getStorageProvider();
    const signedUrl = await storage.getSignedDownload({
      storageKey: fileDoc.storageKey,
      resourceType: fileDoc.resourceType,
      deliveryType: fileDoc.deliveryType,
      fileName: fileDoc.fileName,
      expiresInSeconds: DOWNLOAD_LINK_EXPIRES_MINUTES * 60,
    });

    const upstream = await fetch(signedUrl);
    if (!upstream.ok || !upstream.body) {
      await logActivity({
        ...payload,
        userId: order.userId ? String(order.userId) : undefined,
        ip,
        userAgent,
        success: false,
        reason: `upstream_error_${upstream.status}`,
      });
      return NextResponse.json(
        { error: "Unable to retrieve file from storage" },
        { status: 502 }
      );
    }

    await logActivity({
      ...payload,
      userId: order.userId ? String(order.userId) : undefined,
      ip,
      userAgent,
      success: true,
    });

    const safeName = sanitizeFileName(fileDoc.fileName);
    return new NextResponse(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": fileDoc.mimeType || "application/octet-stream",
        "Content-Disposition": `attachment; filename="${safeName}"`,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    console.error("[Secure Download Error]", err);
    await logActivity({
      ...payload,
      userId: order.userId ? String(order.userId) : undefined,
      ip,
      userAgent,
      success: false,
      reason: "storage_exception",
    });
    return NextResponse.json(
      { error: "Download failed" },
      { status: 500 }
    );
  }
}
