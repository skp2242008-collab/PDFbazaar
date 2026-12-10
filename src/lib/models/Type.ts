import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const typeSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    slug: { type: String, required: true, lowercase: true, trim: true },
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: "Category",
      required: true,
      index: true,
    },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

typeSchema.index({ categoryId: 1, slug: 1 }, { unique: true });
typeSchema.index({ categoryId: 1, isActive: 1, order: 1 });

export type TypeDoc = InferSchemaType<typeof typeSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const Type: Model<TypeDoc> =
  (mongoose.models.Type as Model<TypeDoc>) ||
  mongoose.model<TypeDoc>("Type", typeSchema);
