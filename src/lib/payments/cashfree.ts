import crypto from "node:crypto";
import { requireCashfreeEnv } from "@/lib/env";
import { hashIdentifier } from "@/lib/rate-limit";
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

function getCashfreeBaseUrl(envMode: "SANDBOX" | "PRODUCTION"): string {
  return envMode === "PRODUCTION"
    ? "https://api.cashfree.com/pg"
    : "https://sandbox.cashfree.com/pg";
}

function getCashfreeHeaders() {
  const env = requireCashfreeEnv();
  return {
    baseUrl: getCashfreeBaseUrl(env.CASHFREE_ENV),
    env,
    headers: {
      "Content-Type": "application/json",
      "x-client-id": env.CASHFREE_CLIENT_ID,
      "x-client-secret": env.CASHFREE_CLIENT_SECRET,
      "x-api-version": env.CASHFREE_API_VERSION,
    },
  };
}

function mapCashfreeStatus(
  orderStatus?: string,
  paymentStatus?: string
): NormalizedPaymentStatus {
  const ps = (paymentStatus || "").toUpperCase();
  const os = (orderStatus || "").toUpperCase();
  if (ps === "SUCCESS" || os === "PAID") return "successful";
  if (
    ps === "FAILED" ||
    ps === "CANCELLED" ||
    ps === "USER_DROPPED" ||
    os === "EXPIRED" ||
    os === "TERMINATED"
  ) {
    return "failed";
  }
  return "pending";
}

export class CashfreePaymentProvider implements PaymentProvider {
  readonly name = "CASHFREE" as const;

  async createOrder(
    input: CreatePaymentOrderInput
  ): Promise<CreatePaymentOrderResult> {
    const { baseUrl, env, headers } = getCashfreeHeaders();

    const res = await fetch(`${baseUrl}/orders`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        order_id: input.orderId,
        order_amount: Number(input.amountInInr.toFixed(2)),
        order_currency: input.currency,
        customer_details: {
          customer_id: hashIdentifier(input.customerEmail),
          customer_email: input.customerEmail,
          customer_phone: "9999999999",
          customer_name: input.customerName || "PDFBazaar Customer",
        },
        order_meta: {
          return_url: input.returnUrl,
          notify_url: input.notifyUrl,
        },
      }),
    });

    const data = (await res.json()) as Record<string, unknown>;
    if (!res.ok || typeof data.payment_session_id !== "string") {
      throw new Error(
        `Cashfree createOrder failed: ${String(data.message || res.statusText)}`
      );
    }

    return {
      gateway: "CASHFREE",
      gatewayOrderId: String(data.cf_order_id || input.orderId),
      paymentSessionId: data.payment_session_id,
      checkoutMode: "cashfree",
      clientPayload: {
        orderId: input.orderId,
        paymentSessionId: data.payment_session_id,
        env: env.CASHFREE_ENV.toLowerCase(),
      },
    };
  }

  async verifyPayment(input: VerifyPaymentInput): Promise<VerifyPaymentResult> {
    const { baseUrl, headers } = getCashfreeHeaders();

    const [orderRes, paymentsRes] = await Promise.all([
      fetch(`${baseUrl}/orders/${encodeURIComponent(input.orderId)}`, {
        method: "GET",
        headers,
      }),
      fetch(
        `${baseUrl}/orders/${encodeURIComponent(input.orderId)}/payments`,
        {
          method: "GET",
          headers,
        }
      ),
    ]);

    if (!orderRes.ok) {
      throw new Error(`Cashfree order verification failed (${orderRes.status})`);
    }

    const orderData = (await orderRes.json()) as Record<string, unknown>;
    const paymentsData = paymentsRes.ok
      ? ((await paymentsRes.json()) as Array<Record<string, unknown>>)
      : [];

    const successfulPayment = paymentsData.find(
      (p) => String(p.payment_status || "").toUpperCase() === "SUCCESS"
    );
    const latestPayment = successfulPayment || paymentsData[0] || {};

    const status = mapCashfreeStatus(
      String(orderData.order_status || ""),
      String(latestPayment.payment_status || "")
    );

    return {
      gateway: "CASHFREE",
      gatewayOrderId: String(orderData.cf_order_id || input.orderId),
      transactionId: String(latestPayment.cf_payment_id || ""),
      status,
      amountInInr: Number(
        latestPayment.payment_amount ?? orderData.order_amount ?? 0
      ),
      raw: { order: orderData, payments: paymentsData },
    };
  }

  async verifyWebhook(input: WebhookVerifyInput): Promise<WebhookVerifyResult> {
    const { env } = getCashfreeHeaders();
    const signature = input.headers.get("x-webhook-signature") || "";
    const timestamp = input.headers.get("x-webhook-timestamp") || "";

    if (!signature || !timestamp) {
      return {
        valid: false,
        eventId: "",
        eventType: "MISSING_HEADERS",
        raw: {},
      };
    }

    const expected = crypto
      .createHmac("sha256", env.CASHFREE_CLIENT_SECRET)
      .update(timestamp + input.rawBody)
      .digest("base64");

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

    const data = (parsed.data || {}) as Record<string, unknown>;
    const order = (data.order || {}) as Record<string, unknown>;
    const payment = (data.payment || {}) as Record<string, unknown>;

    const eventType = String(parsed.type || "");
    const eventId =
      input.headers.get("x-idempotency-key") ||
      crypto
        .createHash("sha256")
        .update(`${timestamp}:${input.rawBody}`)
        .digest("hex");

    const status = mapCashfreeStatus(
      undefined,
      String(payment.payment_status || "")
    );

    return {
      valid,
      eventId,
      eventType,
      orderId: typeof order.order_id === "string" ? order.order_id : undefined,
      gatewayOrderId: order.cf_order_id
        ? String(order.cf_order_id)
        : typeof order.order_id === "string"
          ? order.order_id
          : undefined,
      transactionId: payment.cf_payment_id
        ? String(payment.cf_payment_id)
        : undefined,
      status,
      amountInInr:
        payment.payment_amount !== undefined
          ? Number(payment.payment_amount)
          : order.order_amount !== undefined
            ? Number(order.order_amount)
            : undefined,
      raw: parsed,
    };
  }

  async refund(input: RefundPaymentInput): Promise<RefundPaymentResult> {
    const { baseUrl, headers } = getCashfreeHeaders();
    const refundId = `REF_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;

    const res = await fetch(
      `${baseUrl}/orders/${encodeURIComponent(input.orderId)}/refunds`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          refund_amount: Number(input.amountInInr.toFixed(2)),
          refund_id: refundId,
          refund_note: input.reason || "Order refund",
        }),
      }
    );

    const data = (await res.json()) as Record<string, unknown>;
    if (!res.ok) {
      throw new Error(
        `Cashfree refund failed: ${String(data.message || res.statusText)}`
      );
    }

    const cfStatus = String(data.refund_status || "").toUpperCase();
    return {
      refundId: String(data.cf_refund_id || refundId),
      status: cfStatus === "SUCCESS" ? "processed" : "pending",
      raw: data,
    };
  }
}
