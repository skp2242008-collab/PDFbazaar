import { NextResponse } from "next/server";
import { getActiveCategoriesWithTypes } from "@/lib/queries/catalog";
import { jsonError } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const categories = await getActiveCategoriesWithTypes();
    return NextResponse.json(
      { categories },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
        },
      }
    );
  } catch (err) {
    return jsonError(err);
  }
}
