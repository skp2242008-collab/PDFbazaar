import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const contactEnquirySchema = new Schema(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    message: { type: String, required: true, trim: true, maxlength: 3000 },
    isRead: { type: Boolean, default: false, index: true },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

contactEnquirySchema.index({ createdAt: -1 });

export type ContactEnquiryDoc = InferSchemaType<typeof contactEnquirySchema> & {
  _id: mongoose.Types.ObjectId;
};

export const ContactEnquiry: Model<ContactEnquiryDoc> =
  (mongoose.models.ContactEnquiry as Model<ContactEnquiryDoc>) ||
  mongoose.model<ContactEnquiryDoc>("ContactEnquiry", contactEnquirySchema);
