export type GatewayName = "CASHFREE" | "RAZORPAY";

export type NormalizedPaymentStatus =
  | "successful"
  | "pending"
  | "failed"
  | "refunded";

export interface CreatePaymentOrderInput {
  orderId: string;
  amountInInr: number;
  currency: "INR";
  customerEmail: string;
  customerName?: string;
  returnUrl: string;
  notifyUrl: string;
}

export interface CreatePaymentOrderResult {
  gateway: GatewayName;
  gatewayOrderId: string;
  paymentSessionId?: string;
  checkoutMode: "cashfree" | "razorpay";
  clientPayload: Record<string, unknown>;
}

export interface VerifyPaymentInput {
  orderId: string;
  gatewayOrderId?: string;
  paymentId?: string;
  signature?: string;
}

export interface VerifyPaymentResult {
  gateway: GatewayName;
  gatewayOrderId: string;
  transactionId: string;
  status: NormalizedPaymentStatus;
  amountInInr: number;
  raw: Record<string, unknown>;
}

export interface WebhookVerifyInput {
  headers: Headers;
  rawBody: string;
}

export interface WebhookVerifyResult {
  valid: boolean;
  eventId: string;
  eventType: string;
  orderId?: string;
  gatewayOrderId?: string;
  transactionId?: string;
  status?: NormalizedPaymentStatus;
  amountInInr?: number;
  raw: Record<string, unknown>;
}

export interface RefundPaymentInput {
  orderId: string;
  transactionId: string;
  amountInInr: number;
  reason?: string;
}

export interface RefundPaymentResult {
  refundId: string;
  status: "pending" | "processed" | "failed";
  raw: Record<string, unknown>;
}

export interface PaymentProvider {
  readonly name: GatewayName;
  createOrder(input: CreatePaymentOrderInput): Promise<CreatePaymentOrderResult>;
  verifyPayment(input: VerifyPaymentInput): Promise<VerifyPaymentResult>;
  verifyWebhook(input: WebhookVerifyInput): Promise<WebhookVerifyResult>;
  refund?(input: RefundPaymentInput): Promise<RefundPaymentResult>;
}
