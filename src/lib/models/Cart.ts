import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const cartSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    items: [
      {
        type: Schema.Types.ObjectId,
        ref: "Product",
      },
    ],
  },
  { timestamps: true }
);

export type CartDoc = InferSchemaType<typeof cartSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const Cart: Model<CartDoc> =
  (mongoose.models.Cart as Model<CartDoc>) ||
  mongoose.model<CartDoc>("Cart", cartSchema);
