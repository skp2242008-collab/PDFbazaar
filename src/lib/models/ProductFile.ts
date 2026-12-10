import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const productFileSchema = new Schema(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: true,
      index: true,
    },
    fileName: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true, trim: true },
    size: { type: Number, required: true, min: 1 },
    storageProvider: { type: String, required: true, default: "CLOUDINARY" },
    storageKey: { type: String, required: true },
    resourceType: {
      type: String,
      enum: ["image", "raw"],
      required: true,
      default: "raw",
    },
    deliveryType: {
      type: String,
      enum: ["upload", "private", "authenticated"],
      required: true,
      default: "private",
    },
  },
  { timestamps: true }
);

export type ProductFileDoc = InferSchemaType<typeof productFileSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const ProductFile: Model<ProductFileDoc> =
  (mongoose.models.ProductFile as Model<ProductFileDoc>) ||
  mongoose.model<ProductFileDoc>("ProductFile", productFileSchema);
