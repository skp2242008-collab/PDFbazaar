import crypto from "node:crypto";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import mongoose from "mongoose";
import { resetEnvCacheForTests } from "@/lib/env";
import { getActivePaymentProvider, resolveActiveGatewayName } from "@/lib/payments";
import { CashfreePaymentProvider } from "@/lib/payments/cashfree";
import { RazorpayPaymentProvider } from "@/lib/payments/razorpay";
import { fulfillOrderPayment } from "@/lib/payments/fulfillment";
import {
  signFileDownloadToken,
  signGuestAccessToken,
  verifyFileDownloadToken,
  verifyGuestAccessToken,
} from "@/lib/downloads/tokens";
import { Category } from "@/lib/models/Category";
import { Type } from "@/lib/models/Type";
import { Product } from "@/lib/models/Product";
import { User } from "@/lib/models/User";
import { Cart } from "@/lib/models/Cart";
import { Order } from "@/lib/models/Order";
import { Payment } from "@/lib/models/Payment";
import { ViewDedupe } from "@/lib/models/ViewDedupe";

const TEST_MONGO_URI = "mongodb://127.0.0.1:27017/pdfbazaar_test_p5";

describe("Phases 3-7: Payments, Webhooks, Idempotency, Cart Clear & Secure Tokens", () => {
  beforeAll(async () => {
    process.env.MONGO_URI = TEST_MONGO_URI;
    process.env.JWT_SECRET =
      "0123456789abcdef0123456789abcdef0123456789abcdef";
    process.env.DOWNLOAD_TOKEN_SECRET =
      "fedcba9876543210fedcba9876543210fedcba9876543210";
    process.env.GOOGLE_ID = "test-id";
    process.env.GOOGLE_SECRET = "test-secret";
    process.env.Admin_email = "admin@pdfbazaar.com";
    process.env.CASHFREE_CLIENT_ID = "cf_test_id";
    process.env.CASHFREE_CLIENT_SECRET = "cf_test_secret_123";
    process.env.RAZORPAY_KEY_ID = "rzp_test_id";
    process.env.RAZORPAY_KEY_SECRET = "rzp_test_secret_123";
    process.env.RAZORPAY_WEBHOOK_SECRET = "rzp_webhook_secret_123";
    // Leave EMAIL_HOST unset so email send is cleanly skipped in unit test
    delete process.env.EMAIL_HOST;
    resetEnvCacheForTests();

    await mongoose.connect(TEST_MONGO_URI);
    await mongoose.connection.dropDatabase();
    await ViewDedupe.syncIndexes();
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  it("verifies Cashfree webhook HMAC-SHA256 signature and rejects invalid signatures", async () => {
    const provider = new CashfreePaymentProvider();
    const timestamp = "1700000000";
    const rawBody = JSON.stringify({
      type: "PAYMENT_SUCCESS_WEBHOOK",
      data: {
        order: { order_id: "PDFB_1001", cf_order_id: 9991, order_amount: 199 },
        payment: {
          cf_payment_id: "555111",
          payment_status: "SUCCESS",
          payment_amount: 199,
        },
      },
    });

    const validSig = crypto
      .createHmac("sha256", "cf_test_secret_123")
      .update(timestamp + rawBody)
      .digest("base64");

    const ok = await provider.verifyWebhook({
      headers: new Headers({
        "x-webhook-timestamp": timestamp,
        "x-webhook-signature": validSig,
      }),
      rawBody,
    });
    expect(ok.valid).toBe(true);
    expect(ok.orderId).toBe("PDFB_1001");
    expect(ok.status).toBe("successful");
    expect(ok.transactionId).toBe("555111");

    const bad = await provider.verifyWebhook({
      headers: new Headers({
        "x-webhook-timestamp": timestamp,
        "x-webhook-signature": "tampered_signature",
      }),
      rawBody,
    });
    expect(bad.valid).toBe(false);
  });

  it("verifies Razorpay webhook HMAC-SHA256 signature and rejects invalid signatures", async () => {
    const provider = new RazorpayPaymentProvider();
    const rawBody = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_ABC123",
            order_id: "order_XYZ999",
            amount: 29900,
            status: "captured",
            notes: { orderId: "PDFB_2002" },
          },
        },
      },
    });

    const validSig = crypto
      .createHmac("sha256", "rzp_webhook_secret_123")
      .update(rawBody)
      .digest("hex");

    const ok = await provider.verifyWebhook({
      headers: new Headers({
        "x-razorpay-signature": validSig,
        "x-razorpay-event-id": "evt_1",
      }),
      rawBody,
    });
    expect(ok.valid).toBe(true);
    expect(ok.orderId).toBe("PDFB_2002");
    expect(ok.gatewayOrderId).toBe("order_XYZ999");
    expect(ok.status).toBe("successful");
    expect(ok.amountInInr).toBe(299);

    const bad = await provider.verifyWebhook({
      headers: new Headers({ "x-razorpay-signature": "bad_hex" }),
      rawBody,
    });
    expect(bad.valid).toBe(false);
  });

  it("fulfills order idempotently, clears user cart, and blocks underpaid amounts", async () => {
    const user = await User.create({
      name: "Buyer",
      email: "buyer@example.com",
      googleId: "google-sub-1",
    });
    const cat = await Category.create({
      name: "NOTES",
      slug: "notes-test",
      icon: "BookOpen",
    });
    const typ = await Type.create({
      name: "IT",
      slug: "it",
      categoryId: cat._id,
    });
    const prod = await Product.create({
      title: "Cloud Architecture Notes",
      slug: "cloud-arch-notes",
      description: "Complete cloud notes PDF.",
      categoryId: cat._id,
      typeId: typ._id,
      price: 500,
      discountPercent: 20, // final 400
    });

    await Cart.create({ userId: user._id, items: [prod._id] });

    await Order.create({
      orderId: "PDFB_IDEMP_1",
      userId: user._id,
      email: "buyer@example.com",
      items: [
        {
          productId: prod._id,
          title: prod.title,
          slug: prod.slug,
          price: 500,
          discountPercent: 20,
          finalPrice: 400,
          fileNames: ["cloud.pdf"],
        },
      ],
      totalAmount: 400,
      currency: "INR",
      status: "pending",
      gateway: "CASHFREE",
    });

    await Payment.create({
      orderId: "PDFB_IDEMP_1",
      gateway: "CASHFREE",
      gatewayOrderId: "cf_ord_1",
      status: "pending",
    });

    // Attempt underpaid spoof (100 < 400)
    const spoofed = await fulfillOrderPayment({
      orderId: "PDFB_IDEMP_1",
      gateway: "CASHFREE",
      gatewayOrderId: "cf_ord_1",
      transactionId: "tx_spoof",
      status: "successful",
      amountInInr: 100,
      rawVerification: {},
    });
    expect(spoofed.status).toBe("failed");

    // Reset to pending to test valid fulfillment + idempotency
    await Order.updateOne(
      { orderId: "PDFB_IDEMP_1" },
      { $set: { status: "pending" } }
    );

    const first = await fulfillOrderPayment({
      orderId: "PDFB_IDEMP_1",
      gateway: "CASHFREE",
      gatewayOrderId: "cf_ord_1",
      transactionId: "tx_real",
      status: "successful",
      amountInInr: 400,
      rawVerification: { ok: true },
      webhookEventId: "evt_unique_1",
    });
    expect(first.status).toBe("successful");
    expect(first.alreadyProcessed).toBe(false);

    // Cart should be cleared
    const cartAfter = await Cart.findOne({ userId: user._id }).lean();
    expect(cartAfter?.items.length).toBe(0);

    // Repeated webhook event with same webhookEventId is ignored idempotently
    const repeat = await fulfillOrderPayment({
      orderId: "PDFB_IDEMP_1",
      gateway: "CASHFREE",
      gatewayOrderId: "cf_ord_1",
      transactionId: "tx_real",
      status: "successful",
      amountInInr: 400,
      rawVerification: { ok: true },
      webhookEventId: "evt_unique_1",
    });
    expect(repeat.alreadyProcessed).toBe(true);
  });

  it("signs and verifies guest access tokens and short-lived download tokens", async () => {
    const guestTok = await signGuestAccessToken("PDFB_1", "Guest@Example.com");
    const guestVerified = await verifyGuestAccessToken(guestTok);
    expect(guestVerified.valid).toBe(true);
    if (guestVerified.valid) {
      expect(guestVerified.email).toBe("guest@example.com");
      expect(guestVerified.orderId).toBe("PDFB_1");
    }

    const tampered = await verifyGuestAccessToken(`${guestTok}x`);
    expect(tampered.valid).toBe(false);

    const fileTok = await signFileDownloadToken({
      orderId: "PDFB_1",
      productId: "65f000000000000000000001",
      fileId: "65f000000000000000000002",
      email: "guest@example.com",
    });
    const fileVerified = await verifyFileDownloadToken(fileTok);
    expect(fileVerified?.fileId).toBe("65f000000000000000000002");

    // ViewDedupe uniqueness prevents duplicate increments
    await ViewDedupe.create({ hash: "view_hash_1" });
    await expect(
      ViewDedupe.create({ hash: "view_hash_1" })
    ).rejects.toThrow();
  });

  it("prioritizes Razorpay whenever Cashfree credentials are missing or PAYMENT_GATEWAY is unset", () => {
    const prevGateway = process.env.PAYMENT_GATEWAY;
    const prevCfId = process.env.CASHFREE_CLIENT_ID;
    const prevCfSecret = process.env.CASHFREE_CLIENT_SECRET;
    const prevRzpId = process.env.RAZORPAY_KEY_ID;
    const prevRzpSecret = process.env.RAZORPAY_KEY_SECRET;

    try {
      // Case 1: PAYMENT_GATEWAY=CASHFREE left in .env, Cashfree keys empty, Razorpay configured
      process.env.PAYMENT_GATEWAY = "CASHFREE";
      process.env.CASHFREE_CLIENT_ID = "";
      process.env.CASHFREE_CLIENT_SECRET = "";
      process.env.RAZORPAY_KEY_ID = "rzp_test_id";
      process.env.RAZORPAY_KEY_SECRET = "rzp_test_secret_123";
      resetEnvCacheForTests();
      expect(resolveActiveGatewayName()).toBe("RAZORPAY");
      expect(getActivePaymentProvider().name).toBe("RAZORPAY");

      // Case 2: Both configured and PAYMENT_GATEWAY=CASHFREE explicitly requested
      process.env.CASHFREE_CLIENT_ID = "cf_test_id";
      process.env.CASHFREE_CLIENT_SECRET = "cf_test_secret_123";
      resetEnvCacheForTests();
      expect(resolveActiveGatewayName()).toBe("CASHFREE");
      expect(getActivePaymentProvider().name).toBe("CASHFREE");

      // Case 3: PAYMENT_GATEWAY unset -> defaults to RAZORPAY priority
      delete process.env.PAYMENT_GATEWAY;
      resetEnvCacheForTests();
      expect(resolveActiveGatewayName()).toBe("RAZORPAY");
      expect(getActivePaymentProvider().name).toBe("RAZORPAY");
    } finally {
      if (prevGateway === undefined) delete process.env.PAYMENT_GATEWAY;
      else process.env.PAYMENT_GATEWAY = prevGateway;
      process.env.CASHFREE_CLIENT_ID = prevCfId ?? "cf_test_id";
      process.env.CASHFREE_CLIENT_SECRET = prevCfSecret ?? "cf_test_secret_123";
      process.env.RAZORPAY_KEY_ID = prevRzpId ?? "rzp_test_id";
      process.env.RAZORPAY_KEY_SECRET = prevRzpSecret ?? "rzp_test_secret_123";
      resetEnvCacheForTests();
    }
  });
});
