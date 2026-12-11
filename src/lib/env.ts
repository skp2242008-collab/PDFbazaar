import { z } from "zod";

const nonEmpty = (name: string) =>
  z.string().trim().min(1, `${name} is required`);

const baseEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_NAME: z.string().trim().min(1).default("PDFBazaar"),
  APP_URL: z.string().trim().url().default("http://localhost:3000"),
  CLIENT_URL: z.string().trim().url().default("http://localhost:3000"),
  MONGO_URI: nonEmpty("MONGO_URI"),
  JWT_SECRET: z
    .string()
    .trim()
    .min(32, "JWT_SECRET must be at least 32 characters"),
  JWT_EXPIRES_IN: z.string().trim().min(1).default("60d"),
  GOOGLE_ID: nonEmpty("GOOGLE_ID"),
  GOOGLE_SECRET: nonEmpty("GOOGLE_SECRET"),
  GOOGLE_REDIRECT_URI: z
    .string()
    .trim()
    .url("GOOGLE_REDIRECT_URI must be a valid URL")
    .default("http://localhost:3000/api/auth/google/callback"),
  Admin_email: z
    .string()
    .trim()
    .email("Admin_email must be a valid email address")
    .transform((v) => v.toLowerCase()),
  STORAGE_PROVIDER: z.enum(["CLOUDINARY"]).default("CLOUDINARY"),
  PAYMENT_GATEWAY: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    z.enum(["RAZORPAY", "CASHFREE"]).default("RAZORPAY")
  ),
  MAX_FILE_SIZE_MB: z.coerce.number().positive().max(100).default(10),
  MAX_PREVIEW_IMAGES: z.coerce.number().int().positive().max(20).default(8),
  DOWNLOAD_LINK_EXPIRES_MINUTES: z.coerce
    .number()
    .int()
    .positive()
    .max(120)
    .default(15),
  GUEST_ACCESS_LINK_EXPIRES_DAYS: z.coerce
    .number()
    .int()
    .positive()
    .max(365)
    .default(30),
});

const cloudinaryEnvSchema = z.object({
  CLOUDINARY_CLOUD_NAME: nonEmpty("CLOUDINARY_CLOUD_NAME"),
  CLOUDINARY_API_KEY: nonEmpty("CLOUDINARY_API_KEY"),
  CLOUDINARY_API_SECRET: nonEmpty("CLOUDINARY_API_SECRET"),
});

const cashfreeEnvSchema = z.object({
  CASHFREE_CLIENT_ID: nonEmpty("CASHFREE_CLIENT_ID"),
  CASHFREE_CLIENT_SECRET: nonEmpty("CASHFREE_CLIENT_SECRET"),
  CASHFREE_ENV: z.enum(["SANDBOX", "PRODUCTION"]).default("SANDBOX"),
  CASHFREE_API_VERSION: z.string().trim().min(1).default("2025-01-01"),
});

const razorpayEnvSchema = z.object({
  RAZORPAY_KEY_ID: nonEmpty("RAZORPAY_KEY_ID"),
  RAZORPAY_KEY_SECRET: nonEmpty("RAZORPAY_KEY_SECRET"),
  RAZORPAY_WEBHOOK_SECRET: nonEmpty("RAZORPAY_WEBHOOK_SECRET"),
});

const downloadEnvSchema = z.object({
  DOWNLOAD_TOKEN_SECRET: z
    .string()
    .trim()
    .min(32, "DOWNLOAD_TOKEN_SECRET must be at least 32 characters"),
  DOWNLOAD_LINK_EXPIRES_MINUTES: z.coerce
    .number()
    .int()
    .positive()
    .max(120)
    .default(15),
  GUEST_ACCESS_LINK_EXPIRES_DAYS: z.coerce
    .number()
    .int()
    .positive()
    .max(365)
    .default(30),
});

const emailEnvSchema = z.object({
  EMAIL_HOST: nonEmpty("EMAIL_HOST"),
  EMAIL_PORT: z.coerce.number().int().positive().default(587),
  EMAIL_SECURE: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  EMAIL_USER: nonEmpty("EMAIL_USER"),
  EMAIL_PASS: nonEmpty("EMAIL_PASS"),
  EMAIL_FROM: nonEmpty("EMAIL_FROM"),
});

export type BaseEnv = z.infer<typeof baseEnvSchema>;

function formatZodError(scope: string, error: z.ZodError): Error {
  const details = error.issues
    .map((issue) => `  - ${issue.path.join(".") || "env"}: ${issue.message}`)
    .join("\n");
  return new Error(
    `[PDFBazaar Config Error] Invalid ${scope} environment configuration:\n${details}\nCheck your .env file against .env.example.`
  );
}

function parseOrThrow<T extends z.ZodTypeAny>(
  schema: T,
  scope: string
): z.infer<T> {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    throw formatZodError(scope, parsed.error);
  }
  return parsed.data;
}

let cachedBaseEnv: BaseEnv | null = null;

export function getEnv(): BaseEnv {
  if (!cachedBaseEnv) {
    cachedBaseEnv = parseOrThrow(baseEnvSchema, "core");
  }
  return cachedBaseEnv;
}

export function resetEnvCacheForTests(): void {
  cachedBaseEnv = null;
}

export function getPublicSiteMeta() {
  return {
    appName: process.env.APP_NAME?.trim() || "PDFBazaar",
    appUrl: process.env.APP_URL?.trim() || "http://localhost:3000",
    clientUrl: process.env.CLIENT_URL?.trim() || "http://localhost:3000",
  };
}

export function requireCloudinaryEnv() {
  return parseOrThrow(cloudinaryEnvSchema, "Cloudinary storage");
}

export function requireCashfreeEnv() {
  return parseOrThrow(cashfreeEnvSchema, "Cashfree payment");
}

export function requireRazorpayEnv() {
  return parseOrThrow(razorpayEnvSchema, "Razorpay payment");
}

export function requireDownloadEnv() {
  return parseOrThrow(downloadEnvSchema, "secure download");
}

export function requireEmailEnv() {
  return parseOrThrow(emailEnvSchema, "SMTP email");
}

export function isEmailConfigured(): boolean {
  return emailEnvSchema.safeParse(process.env).success;
}

export function isRazorpayConfigured(): boolean {
  return Boolean(
    process.env.RAZORPAY_KEY_ID?.trim() &&
      process.env.RAZORPAY_KEY_SECRET?.trim()
  );
}

export function isCashfreeConfigured(): boolean {
  return Boolean(
    process.env.CASHFREE_CLIENT_ID?.trim() &&
      process.env.CASHFREE_CLIENT_SECRET?.trim()
  );
}
