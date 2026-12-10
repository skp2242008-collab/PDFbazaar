import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const previewImageSchema = new Schema(
  {
    publicId: { type: String, required: true },
    url: { type: String, required: true },
    alt: { type: String, default: "" },
  },
  { _id: false }
);

const productSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 180 },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: { type: String, required: true, trim: true, maxlength: 8000 },
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: "Category",
      required: true,
      index: true,
    },
    typeId: {
      type: Schema.Types.ObjectId,
      ref: "Type",
      required: true,
      index: true,
    },
    price: { type: Number, required: true, min: 0 },
    discountPercent: { type: Number, default: 0, min: 0, max: 99 },
    rating: { type: Number, default: 4.8, min: 0, max: 5 },
    viewCount: { type: Number, default: 0, min: 0 },
    previewImages: { type: [previewImageSchema], default: [] },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

productSchema.index({ isActive: 1, categoryId: 1, typeId: 1, createdAt: -1 });
productSchema.index({ isActive: 1, createdAt: -1 });
productSchema.index({ title: "text", description: "text" });

export type ProductDoc = InferSchemaType<typeof productSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const Product: Model<ProductDoc> =
  (mongoose.models.Product as Model<ProductDoc>) ||
  mongoose.model<ProductDoc>("Product", productSchema);
