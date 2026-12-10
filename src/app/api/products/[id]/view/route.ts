import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { connectDB } from "@/lib/db/mongoose";
import { Product } from "@/lib/models/Product";
import { ViewDedupe } from "@/lib/models/ViewDedupe";
import { objectIdSchema } from "@/lib/validators";
import {
  checkRateLimit,
  getClientIp,
  hashIdentifier,
} from "@/lib/rate-limit";
import { AppError, jsonError } from "@/lib/errors";
import { invalidateCatalogCache } from "@/lib/cache";

const BOT_UA_PATTERN =
  /(bot|crawler|spider|slurp|bingpreview|facebookexternalhit|whatsapp|telegrambot|curl|wget|python-requests|axios|headless|phantom|lighthouse|pingdom|uptime)/i;

const VIEW_COOKIE = "pdfbazaar_vid";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    objectIdSchema.parse(id);

    const ua = req.headers.get("user-agent") || "";
    if (!ua || BOT_UA_PATTERN.test(ua)) {
      return NextResponse.json({ incremented: false, reason: "bot_filtered" });
    }

    const ip = getClientIp(req);
    const rl = checkRateLimit(`view:${ip}`, 60, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { incremented: false, reason: "rate_limited" },
        { status: 429 }
      );
    }

    await connectDB();

    const product = await Product.findOne({ _id: id, isActive: true })
      .select("viewCount")
      .lean();
    if (!product) {
      throw new AppError("Product not found", 404, "NOT_FOUND");
    }

    let viewerId = req.cookies.get(VIEW_COOKIE)?.value;
    let shouldSetCookie = false;
    if (!viewerId || viewerId.length < 12) {
      viewerId = crypto.randomBytes(16).toString("hex");
      shouldSetCookie = true;
    }

    // Dedupe on both IP+UA and viewer cookie so clearing cookies alone or sharing NAT doesn't trivially inflate
    const dedupeHash = hashIdentifier(`${ip}|${viewerId}|${id}`);

    let incremented = false;
    let viewCount = product.viewCount ?? 0;

    const alreadyViewed = await ViewDedupe.exists({ hash: dedupeHash });
    if (!alreadyViewed) {
      try {
        await ViewDedupe.create({ hash: dedupeHash });
        const updated = await Product.findByIdAndUpdate(
          id,
          { $inc: { viewCount: 1 } },
          { new: true, select: "viewCount" }
        ).lean();
        if (updated) {
          viewCount = updated.viewCount;
          incremented = true;
          invalidateCatalogCache("products:");
        }
      } catch (err: unknown) {
        // Mongo duplicate key error (11000) means already counted within 6h TTL window
        const mongoCode = (err as { code?: number })?.code;
        if (mongoCode !== 11000) {
          throw err;
        }
      }
    }

    const res = NextResponse.json({ incremented, viewCount });
    if (shouldSetCookie) {
      res.cookies.set(VIEW_COOKIE, viewerId, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }
    return res;
  } catch (err) {
    return jsonError(err);
  }
}
