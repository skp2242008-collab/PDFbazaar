import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const paymentSchema = new Schema(
  {
    orderId: { type: String, required: true, index: true },
    gateway: {
      type: String,
      enum: ["CASHFREE", "RAZORPAY"],
      required: true,
    },
    gatewayOrderId: { type: String, required: true, index: true },
    transactionId: { type: String, default: "", index: true },
    status: {
      type: String,
      enum: ["pending", "successful", "failed", "refunded"],
      default: "pending",
      index: true,
    },
    rawVerification: { type: Schema.Types.Mixed, default: {} },
    webhookEventIds: { type: [String], default: [] },
  },
  { timestamps: true }
);

paymentSchema.index({ gateway: 1, gatewayOrderId: 1 }, { unique: true });

export type PaymentDoc = InferSchemaType<typeof paymentSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const Payment: Model<PaymentDoc> =
  (mongoose.models.Payment as Model<PaymentDoc>) ||
  mongoose.model<PaymentDoc>("Payment", paymentSchema);
