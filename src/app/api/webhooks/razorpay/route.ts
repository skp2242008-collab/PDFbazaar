import { NextRequest, NextResponse } from "next/server";
import { getPaymentProviderByName } from "@/lib/payments";
import { fulfillOrderPayment } from "@/lib/payments/fulfillment";
import { jsonError } from "@/lib/errors";

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const provider = getPaymentProviderByName("RAZORPAY");
    const verified = await provider.verifyWebhook({
      headers: req.headers,
      rawBody,
    });

    if (!verified.valid) {
      return NextResponse.json(
        { error: "Invalid Razorpay webhook signature" },
        { status: 401 }
      );
    }

    if (verified.status && (verified.orderId || verified.gatewayOrderId)) {
      await fulfillOrderPayment({
        orderId: verified.orderId,
        gateway: "RAZORPAY",
        gatewayOrderId: verified.gatewayOrderId,
        transactionId: verified.transactionId,
        status: verified.status,
        amountInInr: verified.amountInInr,
        rawVerification: verified.raw,
        webhookEventId: verified.eventId,
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return jsonError(err);
  }
}
