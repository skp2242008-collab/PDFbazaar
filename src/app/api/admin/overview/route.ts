import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db/mongoose";
import { requireAdmin } from "@/lib/auth/admin";
import { Product } from "@/lib/models/Product";
import { User } from "@/lib/models/User";
import { Order } from "@/lib/models/Order";
import { ContactEnquiry } from "@/lib/models/ContactEnquiry";
import { jsonError } from "@/lib/errors";

export async function GET() {
  try {
    await requireAdmin();
    await connectDB();

    const fourteenDaysAgo = new Date();
    fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 13);
    fourteenDaysAgo.setHours(0, 0, 0, 0);

    const [
      totalProducts,
      registeredUsers,
      unreadEnquiries,
      orderFacet,
      recentUsers,
    ] = await Promise.all([
      Product.countDocuments(),
      User.countDocuments(),
      ContactEnquiry.countDocuments({ isRead: false }),
      Order.aggregate<{
        summary: Array<{
          totalOrders: number;
          successfulPayments: number;
          pendingPayments: number;
          failedPayments: number;
          totalRevenue: number;
        }>;
        dailySeries: Array<{
          _id: string;
          orders: number;
          paidOrders: number;
          revenue: number;
        }>;
        recentOrders: Array<{
          orderId: string;
          email: string;
          totalAmount: number;
          status: string;
          gateway: string;
          items: unknown[];
          createdAt: Date;
        }>;
      }>([
        {
          $facet: {
            summary: [
              {
                $group: {
                  _id: null,
                  totalOrders: { $sum: 1 },
                  successfulPayments: {
                    $sum: {
                      $cond: [{ $eq: ["$status", "successful"] }, 1, 0],
                    },
                  },
                  pendingPayments: {
                    $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] },
                  },
                  failedPayments: {
                    $sum: { $cond: [{ $eq: ["$status", "failed"] }, 1, 0] },
                  },
                  totalRevenue: {
                    $sum: {
                      $cond: [
                        { $eq: ["$status", "successful"] },
                        "$totalAmount",
                        0,
                      ],
                    },
                  },
                },
              },
            ],
            dailySeries: [
              { $match: { createdAt: { $gte: fourteenDaysAgo } } },
              {
                $group: {
                  _id: {
                    $dateToString: { format: "%Y-%m-%d", date: "$createdAt" },
                  },
                  orders: { $sum: 1 },
                  paidOrders: {
                    $sum: {
                      $cond: [{ $eq: ["$status", "successful"] }, 1, 0],
                    },
                  },
                  revenue: {
                    $sum: {
                      $cond: [
                        { $eq: ["$status", "successful"] },
                        "$totalAmount",
                        0,
                      ],
                    },
                  },
                },
              },
              { $sort: { _id: 1 } },
            ],
            recentOrders: [
              { $sort: { createdAt: -1 } },
              { $limit: 8 },
              {
                $project: {
                  orderId: 1,
                  email: 1,
                  totalAmount: 1,
                  status: 1,
                  gateway: 1,
                  items: 1,
                  createdAt: 1,
                },
              },
            ],
          },
        },
      ]),
      User.find()
        .sort({ createdAt: -1 })
        .limit(8)
        .select("name email avatar createdAt")
        .lean(),
    ]);

    const summary = orderFacet[0]?.summary[0] ?? {
      totalOrders: 0,
      successfulPayments: 0,
      pendingPayments: 0,
      failedPayments: 0,
      totalRevenue: 0,
    };
    const dailySeries = orderFacet[0]?.dailySeries ?? [];
    const recentOrders = orderFacet[0]?.recentOrders ?? [];

    const seriesMap = new Map(dailySeries.map((d) => [d._id, d]));
    const chartData: Array<{
      date: string;
      revenue: number;
      orders: number;
      paidOrders: number;
    }> = [];
    for (let i = 0; i < 14; i += 1) {
      const d = new Date(fourteenDaysAgo);
      d.setDate(fourteenDaysAgo.getDate() + i);
      const key = d.toISOString().slice(0, 10);
      const found = seriesMap.get(key);
      chartData.push({
        date: key,
        revenue: found?.revenue ?? 0,
        orders: found?.orders ?? 0,
        paidOrders: found?.paidOrders ?? 0,
      });
    }

    return NextResponse.json({
      stats: {
        totalProducts,
        registeredUsers,
        totalOrders: summary.totalOrders,
        successfulPayments: summary.successfulPayments,
        pendingOrFailedPayments:
          summary.pendingPayments + summary.failedPayments,
        pendingPayments: summary.pendingPayments,
        failedPayments: summary.failedPayments,
        unreadEnquiries,
        totalRevenue: summary.totalRevenue,
      },
      chartData,
      recentOrders: recentOrders.map((o) => ({
        orderId: o.orderId,
        email: o.email,
        totalAmount: o.totalAmount,
        status: o.status,
        gateway: o.gateway,
        itemCount: Array.isArray(o.items) ? o.items.length : 0,
        createdAt: o.createdAt,
      })),
      recentUsers: recentUsers.map((u) => ({
        _id: String(u._id),
        name: u.name,
        email: u.email,
        avatar: u.avatar || "",
        createdAt: u.createdAt,
      })),
    });
  } catch (err) {
    return jsonError(err);
  }
}
