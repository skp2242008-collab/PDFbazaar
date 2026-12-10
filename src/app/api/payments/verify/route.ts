import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";
import { connectDB } from "@/lib/db/mongoose";
import { getSessionUser } from "@/lib/auth/session";
import { Order } from "@/lib/models/Order";
import { Payment } from "@/lib/models/Payment";
import { getPaymentProviderByName } from "@/lib/payments";
import { fulfillOrderPayment } from "@/lib/payments/fulfillment";
import { signGuestAccessToken } from "@/lib/downloads/tokens";
import { paymentVerifySchema } from "@/lib/validators";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getEnv } from "@/lib/env";
import { AppError, jsonError } from "@/lib/errors";
import { PENDING_ORDER_COOKIE } from "@/lib/payments/constants";

async function hasPendingCookieOwnership(
  req: NextRequest,
  orderId: string
): Promise<boolean> {
  const token = req.cookies.get(PENDING_ORDER_COOKIE)?.value;
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(
      token,
      new TextEncoder().encode(getEnv().JWT_SECRET),
      { algorithms: ["HS256"] }
    );
    return payload.purpose === "pending_order" && payload.orderId === orderId;
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`pay_verify:${ip}`, 30, 60_000);
    if (!rl.allowed) {
      throw new AppError("Too many verification requests", 429, "RATE_LIMITED");
    }

    const body = await req.json();
    const data = paymentVerifySchema.parse(body);

    await connectDB();

    const [order, payment] = await Promise.all([
      Order.findOne({ orderId: data.orderId }).lean(),
      Payment.findOne({ orderId: data.orderId }).lean(),
    ]);

    if (!order || !payment) {
      throw new AppError("Order not found", 404, "NOT_FOUND");
    }

    const provider = getPaymentProviderByName(order.gateway);
    const verified = await provider.verifyPayment({
      orderId: order.orderId,
      gatewayOrderId: data.gatewayOrderId || payment.gatewayOrderId,
      paymentId: data.paymentId,
      signature: data.signature,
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

    const sessionUser = await getSessionUser();
    const isOwner =
      (sessionUser &&
        (String(order.userId || "") === sessionUser.userId ||
          order.email.toLowerCase() === sessionUser.email.toLowerCase())) ||
      (await hasPendingCookieOwnership(req, order.orderId));

    let guestAccessToken: string | undefined;
    if (result.status === "successful" && isOwner) {
      guestAccessToken = await signGuestAccessToken(order.orderId, order.email);
    }

    return NextResponse.json({
      orderId: order.orderId,
      status: result.status,
      ...(guestAccessToken ? { guestAccessToken } : {}),
    });
  } catch (err) {
    return jsonError(err);
  }
}
