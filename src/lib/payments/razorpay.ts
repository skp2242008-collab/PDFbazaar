import crypto from "node:crypto";
import { requireRazorpayEnv } from "@/lib/env";
import type {
  CreatePaymentOrderInput,
  CreatePaymentOrderResult,
  NormalizedPaymentStatus,
  PaymentProvider,
  RefundPaymentInput,
  RefundPaymentResult,
  VerifyPaymentInput,
  VerifyPaymentResult,
  WebhookVerifyInput,
  WebhookVerifyResult,
} from "@/lib/payments/types";

function getRazorpayConfig() {
  const env = requireRazorpayEnv();
  const basicAuth = Buffer.from(
    `${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`
  ).toString("base64");

  return {
    env,
    baseUrl: "https://api.razorpay.com/v1",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Basic ${basicAuth}`,
    },
  };
}

function mapRazorpayStatus(status?: string): NormalizedPaymentStatus {
  const s = (status || "").toLowerCase();
  if (s === "captured" || s === "paid") return "successful";
  if (s === "refunded") return "refunded";
  if (s === "failed") return "failed";
  return "pending";
}

export class RazorpayPaymentProvider implements PaymentProvider {
  readonly name = "RAZORPAY" as const;

  async createOrder(
    input: CreatePaymentOrderInput
  ): Promise<CreatePaymentOrderResult> {
    const { env, baseUrl, headers } = getRazorpayConfig();
    const amountPaise = Math.round(input.amountInInr * 100);

    const res = await fetch(`${baseUrl}/orders`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        amount: amountPaise,
        currency: input.currency,
        receipt: input.orderId,
        notes: {
          orderId: input.orderId,
          email: input.customerEmail,
        },
      }),
    });

    const data = (await res.json()) as Record<string, unknown>;
    if (!res.ok || typeof data.id !== "string") {
      throw new Error(
        `Razorpay createOrder failed: ${JSON.stringify(data.error || res.statusText)}`
      );
    }

    return {
      gateway: "RAZORPAY",
      gatewayOrderId: data.id,
      checkoutMode: "razorpay",
      clientPayload: {
        keyId: env.RAZORPAY_KEY_ID,
        razorpayOrderId: data.id,
        amountPaise,
        currency: input.currency,
        orderId: input.orderId,
        email: input.customerEmail,
        name: input.customerName || "PDFBazaar Customer",
      },
    };
  }

  async verifyPayment(input: VerifyPaymentInput): Promise<VerifyPaymentResult> {
    const { env, baseUrl, headers } = getRazorpayConfig();

    if (!input.gatewayOrderId) {
      throw new Error("Razorpay gatewayOrderId is required for verification");
    }

    if (input.signature && input.paymentId) {
      const expectedSig = crypto
        .createHmac("sha256", env.RAZORPAY_KEY_SECRET)
        .update(`${input.gatewayOrderId}|${input.paymentId}`)
        .digest("hex");

      const sigBuf = Buffer.from(input.signature, "utf8");
      const expBuf = Buffer.from(expectedSig, "utf8");
      const matches =
        sigBuf.length === expBuf.length &&
        crypto.timingSafeEqual(sigBuf, expBuf);

      if (!matches) {
        throw new Error("Razorpay payment signature verification failed");
      }
    }

    const [orderRes, paymentsRes] = await Promise.all([
      fetch(`${baseUrl}/orders/${encodeURIComponent(input.gatewayOrderId)}`, {
        method: "GET",
        headers,
      }),
      fetch(
        `${baseUrl}/orders/${encodeURIComponent(input.gatewayOrderId)}/payments`,
        {
          method: "GET",
          headers,
        }
      ),
    ]);

    if (!orderRes.ok) {
      throw new Error(`Razorpay order verification failed (${orderRes.status})`);
    }

    const orderData = (await orderRes.json()) as Record<string, unknown>;
    const paymentsPayload = paymentsRes.ok
      ? ((await paymentsRes.json()) as {
          items?: Array<Record<string, unknown>>;
        })
      : { items: [] };

    const items = paymentsPayload.items || [];
    const captured = items.find(
      (p) => String(p.status || "").toLowerCase() === "captured"
    );
    const matchedPayment =
      captured ||
      items.find((p) => String(p.id || "") === input.paymentId) ||
      items[0] ||
      {};

    const status = mapRazorpayStatus(
      String(matchedPayment.status || orderData.status || "")
    );

    const amountPaise = Number(
      matchedPayment.amount ?? orderData.amount ?? 0
    );

    return {
      gateway: "RAZORPAY",
      gatewayOrderId: input.gatewayOrderId,
      transactionId: String(matchedPayment.id || input.paymentId || ""),
      status,
      amountInInr: amountPaise / 100,
      raw: { order: orderData, payments: items },
    };
  }

  async verifyWebhook(input: WebhookVerifyInput): Promise<WebhookVerifyResult> {
    const env = requireRazorpayEnv();
    const signature = input.headers.get("x-razorpay-signature") || "";

    if (!signature) {
      return {
        valid: false,
        eventId: "",
        eventType: "MISSING_SIGNATURE",
        raw: {},
      };
    }

    const expected = crypto
      .createHmac("sha256", env.RAZORPAY_WEBHOOK_SECRET)
      .update(input.rawBody)
      .digest("hex");

    const sigBuf = Buffer.from(signature, "utf8");
    const expBuf = Buffer.from(expected, "utf8");
    const valid =
      sigBuf.length === expBuf.length &&
      crypto.timingSafeEqual(sigBuf, expBuf);

    let parsed: Record<string, unknown> = {};
    try {
      parsed = JSON.parse(input.rawBody) as Record<string, unknown>;
    } catch {
      return { valid: false, eventId: "", eventType: "INVALID_JSON", raw: {} };
    }

    const eventType = String(parsed.event || "");
    const payload = (parsed.payload || {}) as Record<string, unknown>;
    const paymentWrapper = (payload.payment || {}) as Record<string, unknown>;
    const paymentEntity = (paymentWrapper.entity || {}) as Record<
      string,
      unknown
    >;
    const orderWrapper = (payload.order || {}) as Record<string, unknown>;
    const orderEntity = (orderWrapper.entity || {}) as Record<string, unknown>;

    const notes = ((paymentEntity.notes || orderEntity.notes || {}) as Record<
      string,
      unknown
    >);

    const eventId =
      input.headers.get("x-razorpay-event-id") ||
      crypto.createHash("sha256").update(input.rawBody).digest("hex");

    const amountPaise = Number(
      paymentEntity.amount ?? orderEntity.amount ?? 0
    );

    return {
      valid,
      eventId,
      eventType,
      orderId:
        typeof notes.orderId === "string"
          ? notes.orderId
          : typeof orderEntity.receipt === "string"
            ? orderEntity.receipt
            : undefined,
      gatewayOrderId:
        typeof paymentEntity.order_id === "string"
          ? paymentEntity.order_id
          : typeof orderEntity.id === "string"
            ? orderEntity.id
            : undefined,
      transactionId:
        typeof paymentEntity.id === "string" ? paymentEntity.id : undefined,
      status:
        eventType === "refund.processed"
          ? "refunded"
          : mapRazorpayStatus(
              String(
                paymentEntity.status ||
                  (eventType === "order.paid" ? "paid" : "")
              )
            ),
      amountInInr: amountPaise > 0 ? amountPaise / 100 : undefined,
      raw: parsed,
    };
  }

  async refund(input: RefundPaymentInput): Promise<RefundPaymentResult> {
    const { baseUrl, headers } = getRazorpayConfig();

    const res = await fetch(
      `${baseUrl}/payments/${encodeURIComponent(input.transactionId)}/refund`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          amount: Math.round(input.amountInInr * 100),
          notes: {
            orderId: input.orderId,
            reason: input.reason || "Order refund",
          },
        }),
      }
    );

    const data = (await res.json()) as Record<string, unknown>;
    if (!res.ok) {
      throw new Error(
        `Razorpay refund failed: ${JSON.stringify(data.error || res.statusText)}`
      );
    }

    return {
      refundId: String(data.id || ""),
      status: String(data.status) === "processed" ? "processed" : "pending",
      raw: data,
    };
  }
}
