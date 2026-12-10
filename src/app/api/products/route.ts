import { NextRequest, NextResponse } from "next/server";
import { getPaginatedProducts } from "@/lib/queries/catalog";
import { jsonError } from "@/lib/errors";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const categorySlug = sp.get("category") || undefined;
    const typeSlug = sp.get("type") || undefined;
    const q = sp.get("q") || undefined;
    const page = Number(sp.get("page") || "1") || 1;
    const limit = Number(sp.get("limit") || "12") || 12;

    const result = await getPaginatedProducts({
      categorySlug,
      typeSlug,
      q,
      page,
      limit,
    });

    return NextResponse.json(result);
  } catch (err) {
    return jsonError(err);
  }
}
