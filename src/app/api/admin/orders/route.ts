import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db/mongoose";
import { requireAdmin } from "@/lib/auth/admin";
import { Order } from "@/lib/models/Order";
import { Payment } from "@/lib/models/Payment";
import { getPaymentProviderByName } from "@/lib/payments";
import { fulfillOrderPayment } from "@/lib/payments/fulfillment";
import { AppError, jsonError } from "@/lib/errors";

export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
    await connectDB();

    const sp = req.nextUrl.searchParams;
    const page = Math.max(1, Number(sp.get("page") || "1") || 1);
    const limit = Math.min(50, Math.max(1, Number(sp.get("limit") || "15") || 15));
    const q = (sp.get("q") || "").trim().slice(0, 100);
    const statusRaw = (sp.get("status") || "all").trim();
    const gatewayRaw = (sp.get("gateway") || "all").trim();
    const status = ["all", "pending", "successful", "failed", "refunded"].includes(statusRaw)
      ? statusRaw
      : "all";
    const gateway = ["all", "CASHFREE", "RAZORPAY"].includes(gatewayRaw)
      ? gatewayRaw
      : "all";

    const filter: Record<string, unknown> = {};
    if (status !== "all") filter.status = status;
    if (gateway !== "all") filter.gateway = gateway;
    if (q) {
      const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { orderId: { $regex: escaped, $options: "i" } },
        { email: { $regex: escaped, $options: "i" } },
      ];
    }

    const skip = (page - 1) * limit;
    const [orders, total] = await Promise.all([
      Order.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Order.countDocuments(filter),
    ]);

    const orderIds = orders.map((o) => o.orderId);
    const payments =
      orderIds.length > 0
        ? await Payment.find({ orderId: { $in: orderIds } })
            .select("orderId gatewayOrderId transactionId status")
            .lean()
        : [];
    const paymentMap = new Map(payments.map((p) => [p.orderId, p]));

    return NextResponse.json({
      orders: orders.map((o) => {
        const pay = paymentMap.get(o.orderId);
        return {
          _id: String(o._id),
          orderId: o.orderId,
          email: o.email,
          items: o.items,
          totalAmount: o.totalAmount,
          currency: o.currency,
          status: o.status,
          gateway: o.gateway,
          gatewayOrderId: pay?.gatewayOrderId || "",
          transactionId: pay?.transactionId || "",
          createdAt: o.createdAt,
        };
      }),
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

const reverifySchema = z.object({
  orderId: z.string().trim().min(4),
});

// Admin can re-verify an order with the official gateway API, never manually force-mark paid
export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
    const body = await req.json();
    const { orderId } = reverifySchema.parse(body);

    await connectDB();

    const [order, payment] = await Promise.all([
      Order.findOne({ orderId }).lean(),
      Payment.findOne({ orderId }).lean(),
    ]);

    if (!order || !payment) {
      throw new AppError("Order or payment record not found", 404);
    }

    const provider = getPaymentProviderByName(order.gateway);
    const verified = await provider.verifyPayment({
      orderId: order.orderId,
      gatewayOrderId: payment.gatewayOrderId,
      paymentId: payment.transactionId || undefined,
    });

    const result = await fulfillOrderPayment({
      orderId: order.orderId,
      gateway: order.gateway,
      gatewayOrderId: verified.gatewayOrderId,
      transactionId: verified.transactionId,
      status: verified.status,
      amountInInr: verified.amountInInr,
      rawVerification: verified.raw,
    });

    return NextResponse.json(result);
  } catch (err) {
    return jsonError(err);
  }
}
