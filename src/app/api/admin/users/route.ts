import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db/mongoose";
import { requireAdmin } from "@/lib/auth/admin";
import { User } from "@/lib/models/User";
import { Order } from "@/lib/models/Order";
import { jsonError } from "@/lib/errors";

export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
    await connectDB();

    const sp = req.nextUrl.searchParams;
    const page = Math.max(1, Number(sp.get("page") || "1") || 1);
    const limit = Math.min(50, Math.max(1, Number(sp.get("limit") || "15") || 15));
    const q = (sp.get("q") || "").trim().slice(0, 100);
    const filterMode = (sp.get("filter") || "all").trim();

    const filter: Record<string, unknown> = {};
    if (q) {
      const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { name: { $regex: escaped, $options: "i" } },
        { email: { $regex: escaped, $options: "i" } },
      ];
    }

    const skip = (page - 1) * limit;

    const [users, total] = await Promise.all([
      User.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .select("name email avatar createdAt")
        .lean(),
      User.countDocuments(filter),
    ]);

    const emails = users.map((u) => u.email.toLowerCase());
    const orderStats =
      emails.length > 0
        ? await Order.aggregate<{
            _id: string;
            purchaseCount: number;
            totalSpent: number;
          }>([
            { $match: { email: { $in: emails }, status: "successful" } },
            {
              $group: {
                _id: "$email",
                purchaseCount: { $sum: 1 },
                totalSpent: { $sum: "$totalAmount" },
              },
            },
          ])
        : [];

    const statsMap = new Map(orderStats.map((s) => [s._id, s]));

    let formatted = users.map((u) => {
      const st = statsMap.get(u.email.toLowerCase());
      return {
        _id: String(u._id),
        name: u.name,
        email: u.email,
        avatar: u.avatar || "",
        createdAt: u.createdAt,
        purchaseCount: st?.purchaseCount ?? 0,
        totalSpent: st?.totalSpent ?? 0,
      };
    });

    if (filterMode === "buyers") {
      formatted = formatted.filter((u) => u.purchaseCount > 0);
    } else if (filterMode === "non_buyers") {
      formatted = formatted.filter((u) => u.purchaseCount === 0);
    }

    return NextResponse.json({
      users: formatted,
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
