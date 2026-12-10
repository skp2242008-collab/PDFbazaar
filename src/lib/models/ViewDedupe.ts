import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const viewDedupeSchema = new Schema({
  hash: { type: String, required: true, unique: true },
  createdAt: { type: Date, default: Date.now, expires: 21600 }, // 6 hours TTL
});

export type ViewDedupeDoc = InferSchemaType<typeof viewDedupeSchema>;

export const ViewDedupe: Model<ViewDedupeDoc> =
  (mongoose.models.ViewDedupe as Model<ViewDedupeDoc>) ||
  mongoose.model<ViewDedupeDoc>("ViewDedupe", viewDedupeSchema);
