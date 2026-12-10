import { z } from "zod";

export const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, "Invalid ID format");

export const categoryCreateSchema = z.object({
  name: z.string().trim().min(2).max(60),
  slug: z.string().trim().min(2).max(80).optional(),
  icon: z.string().trim().min(1).max(40).default("FileText"),
  description: z.string().trim().max(300).optional().default(""),
  order: z.coerce.number().int().min(0).max(1000).default(0),
  isActive: z.boolean().default(true),
});

export const categoryUpdateSchema = categoryCreateSchema.partial();

export const typeCreateSchema = z.object({
  name: z.string().trim().min(1).max(80),
  slug: z.string().trim().min(1).max(100).optional(),
  categoryId: objectIdSchema,
  order: z.coerce.number().int().min(0).max(1000).default(0),
  isActive: z.boolean().default(true),
});

export const typeUpdateSchema = typeCreateSchema.partial();

export const previewImageSchema = z.object({
  publicId: z.string().trim().min(1),
  url: z.string().trim().url(),
  alt: z.string().trim().max(160).optional().default(""),
});

export const productCreateSchema = z.object({
  title: z.string().trim().min(3).max(180),
  slug: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().min(10).max(8000),
  categoryId: objectIdSchema,
  typeId: objectIdSchema,
  price: z.coerce.number().min(0).max(1_000_000),
  discountPercent: z.coerce.number().min(0).max(99).default(0),
  rating: z.coerce.number().min(0).max(5).default(4.8),
  previewImages: z.array(previewImageSchema).max(20).default([]),
  isActive: z.boolean().default(true),
});

export const productUpdateSchema = productCreateSchema.partial();

export const cartMutateSchema = z.object({
  productId: objectIdSchema,
});

export const cartMergeSchema = z.object({
  productIds: z.array(objectIdSchema).max(100),
});

export const checkoutCreateSchema = z.object({
  productIds: z.array(objectIdSchema).min(1).max(50),
  email: z.string().trim().email("Please enter a valid email address").optional(),
});

export const paymentVerifySchema = z.object({
  orderId: z.string().trim().min(4).max(100),
  gatewayOrderId: z.string().trim().optional(),
  paymentId: z.string().trim().optional(),
  signature: z.string().trim().optional(),
});

export const resendLinkSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
});

export const contactEnquirySchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  message: z
    .string()
    .trim()
    .min(3, "Please enter your message")
    .max(3000, "Message is too long (max 3000 characters)"),
});

export const enquiryUpdateSchema = z.object({
  isRead: z.boolean(),
});

export const reassignDeleteSchema = z.object({
  reassignToId: objectIdSchema.optional(),
});
