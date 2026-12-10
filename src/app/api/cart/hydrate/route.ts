import { NextRequest, NextResponse } from "next/server";
import { getProductsByIds } from "@/lib/queries/catalog";
import { cartMergeSchema } from "@/lib/validators";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { AppError, jsonError } from "@/lib/errors";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`cart_hydrate:${ip}`, 60, 60_000);
    if (!rl.allowed) {
      throw new AppError("Too many requests", 429, "RATE_LIMITED");
    }
    const body = await req.json();
    const { productIds } = cartMergeSchema.parse(body);
    const items = await getProductsByIds(productIds);
    return NextResponse.json({ items });
  } catch (err) {
    return jsonError(err);
  }
}
