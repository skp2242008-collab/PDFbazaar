import { connectDB } from "@/lib/db/mongoose";
import { Order } from "@/lib/models/Order";
import { Payment } from "@/lib/models/Payment";
import { Cart } from "@/lib/models/Cart";
import { getPublicSiteMeta, isEmailConfigured, requireDownloadEnv } from "@/lib/env";
import { signGuestAccessToken } from "@/lib/downloads/tokens";
import { sendPurchaseConfirmationEmail } from "@/lib/email/mailer";
import type { GatewayName, NormalizedPaymentStatus } from "@/lib/payments/types";

export interface FulfillPaymentInput {
  orderId?: string;
  gateway: GatewayName;
  gatewayOrderId?: string;
  transactionId?: string;
  status: NormalizedPaymentStatus;
  amountInInr?: number;
  rawVerification: Record<string, unknown>;
  webhookEventId?: string;
}

export async function fulfillOrderPayment(input: FulfillPaymentInput) {
  await connectDB();

  // Locate payment/order
  let order = input.orderId
    ? await Order.findOne({ orderId: input.orderId })
    : null;

  const payment = input.gatewayOrderId
    ? await Payment.findOne({
        gateway: input.gateway,
        gatewayOrderId: input.gatewayOrderId,
      })
    : input.orderId
      ? await Payment.findOne({ orderId: input.orderId })
      : null;

  if (!order && payment) {
    order = await Order.findOne({ orderId: payment.orderId });
  }

  if (!order) {
    return { found: false, alreadyProcessed: false, status: input.status };
  }

  // Idempotency guard for webhooks
  if (input.webhookEventId && payment) {
    const claimed = await Payment.findOneAndUpdate(
      {
        _id: payment._id,
        webhookEventIds: { $ne: input.webhookEventId },
      },
      {
        $addToSet: { webhookEventIds: input.webhookEventId },
      },
      { new: true }
    );
    if (!claimed) {
      return {
        found: true,
        alreadyProcessed: true,
        orderId: order.orderId,
        status: order.status,
      };
    }
  }

  // Never mark paid if verified amount is less than order total
  let effectiveStatus = input.status;
  if (
    effectiveStatus === "successful" &&
    typeof input.amountInInr === "number" &&
    input.amountInInr + 0.01 < order.totalAmount
  ) {
    effectiveStatus = "failed";
  }

  // Update Payment record (never downgrade successful to pending/failed)
  if (payment) {
    const shouldUpdatePaymentStatus =
      payment.status !== "successful" || effectiveStatus === "refunded";
    await Payment.updateOne(
      { _id: payment._id },
      {
        $set: {
          ...(input.transactionId ? { transactionId: input.transactionId } : {}),
          ...(shouldUpdatePaymentStatus ? { status: effectiveStatus } : {}),
          rawVerification: input.rawVerification,
        },
      }
    );
  }

  if (effectiveStatus === "successful") {
    // Atomic transition ensures fulfillment runs once even under concurrent webhook + callback
    const transitioned = await Order.findOneAndUpdate(
      { orderId: order.orderId, status: { $ne: "successful" } },
      { $set: { status: "successful" } },
      { new: true }
    );

    if (transitioned) {
      // 1. Clear purchased items from logged-in user's DB cart
      if (transitioned.userId && !transitioned.cartClearedAt) {
        const purchasedIds = transitioned.items.map(
          (item: { productId: unknown }) => item.productId
        );
        await Promise.all([
          Cart.updateOne(
            { userId: transitioned.userId },
            { $pull: { items: { $in: purchasedIds } } }
          ),
          Order.updateOne(
            { _id: transitioned._id },
            { $set: { cartClearedAt: new Date() } }
          ),
        ]);
      }

      // 2. Send confirmation email with signed access link (atomic single-send guard)
      const emailClaimed = await Order.findOneAndUpdate(
        {
          _id: transitioned._id,
          confirmationEmailSentAt: { $exists: false },
        },
        { $set: { confirmationEmailSentAt: new Date() } },
        { new: true }
      );

      if (emailClaimed && isEmailConfigured()) {
        try {
          const { GUEST_ACCESS_LINK_EXPIRES_DAYS } = requireDownloadEnv();
          const { appUrl } = getPublicSiteMeta();
          const token = await signGuestAccessToken(
            transitioned.orderId,
            transitioned.email
          );
          const accessUrl = `${appUrl.replace(/\/$/, "")}/orders/guest?token=${encodeURIComponent(token)}`;

          await sendPurchaseConfirmationEmail({
            to: transitioned.email,
            orderId: transitioned.orderId,
            items: transitioned.items,
            totalAmount: transitioned.totalAmount,
            accessUrl,
            expiresDays: GUEST_ACCESS_LINK_EXPIRES_DAYS,
          });
        } catch (emailErr) {
          console.error(
            `[Order Email Error] Order ${transitioned.orderId}:`,
            emailErr
          );
          // Roll back confirmationEmailSentAt so retry/resend can still succeed
          await Order.updateOne(
            { _id: transitioned._id },
            { $unset: { confirmationEmailSentAt: "" } }
          );
        }
      }
    }

    return {
      found: true,
      alreadyProcessed: !transitioned,
      orderId: order.orderId,
      status: "successful" as const,
    };
  }

  if (effectiveStatus === "refunded") {
    await Order.updateOne(
      { orderId: order.orderId },
      { $set: { status: "refunded" } }
    );
    return {
      found: true,
      alreadyProcessed: false,
      orderId: order.orderId,
      status: "refunded" as const,
    };
  }

  if (effectiveStatus === "failed" && order.status === "pending") {
    await Order.updateOne(
      { orderId: order.orderId, status: "pending" },
      { $set: { status: "failed" } }
    );
  }

  return {
    found: true,
    alreadyProcessed: false,
    orderId: order.orderId,
    status: effectiveStatus,
  };
}
