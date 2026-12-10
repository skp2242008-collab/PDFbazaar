import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const downloadActivitySchema = new Schema(
  {
    orderId: { type: String, required: true, index: true },
    productId: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: true,
      index: true,
    },
    fileId: {
      type: Schema.Types.ObjectId,
      ref: "ProductFile",
      required: true,
    },
    email: { type: String, required: true, lowercase: true, trim: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: false },
    ip: { type: String, default: "" },
    userAgent: { type: String, default: "" },
    success: { type: Boolean, required: true },
    reason: { type: String, default: "" },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

downloadActivitySchema.index({ createdAt: -1 });

export type DownloadActivityDoc = InferSchemaType<
  typeof downloadActivitySchema
> & {
  _id: mongoose.Types.ObjectId;
};

export const DownloadActivity: Model<DownloadActivityDoc> =
  (mongoose.models.DownloadActivity as Model<DownloadActivityDoc>) ||
  mongoose.model<DownloadActivityDoc>(
    "DownloadActivity",
    downloadActivitySchema
  );
