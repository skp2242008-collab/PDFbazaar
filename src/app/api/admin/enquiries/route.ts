import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db/mongoose";
import { requireAdmin } from "@/lib/auth/admin";
import { ContactEnquiry } from "@/lib/models/ContactEnquiry";
import { jsonError } from "@/lib/errors";

export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
    await connectDB();

    const sp = req.nextUrl.searchParams;
    const page = Math.max(1, Number(sp.get("page") || "1") || 1);
    const limit = Math.min(50, Math.max(1, Number(sp.get("limit") || "20") || 20));
    const status = (sp.get("status") || "all").trim();

    const filter: Record<string, unknown> = {};
    if (status === "unread") filter.isRead = false;
    if (status === "read") filter.isRead = true;

    const skip = (page - 1) * limit;
    const [enquiries, total] = await Promise.all([
      ContactEnquiry.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      ContactEnquiry.countDocuments(filter),
    ]);

    return NextResponse.json({
      enquiries: enquiries.map((e) => ({
        _id: String(e._id),
        email: e.email,
        message: e.message,
        isRead: e.isRead,
        createdAt: e.createdAt,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}
