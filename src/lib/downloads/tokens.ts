import { SignJWT, jwtVerify, errors as joseErrors } from "jose";
import { requireDownloadEnv } from "@/lib/env";

function getDownloadSecret(): Uint8Array {
  const { DOWNLOAD_TOKEN_SECRET } = requireDownloadEnv();
  return new TextEncoder().encode(DOWNLOAD_TOKEN_SECRET);
}

export async function signGuestAccessToken(
  orderId: string,
  email: string
): Promise<string> {
  const { GUEST_ACCESS_LINK_EXPIRES_DAYS } = requireDownloadEnv();
  return new SignJWT({
    purpose: "guest_order_access",
    orderId,
    email: email.toLowerCase().trim(),
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${GUEST_ACCESS_LINK_EXPIRES_DAYS}d`)
    .sign(getDownloadSecret());
}

export async function verifyGuestAccessToken(token: string): Promise<
  | { valid: true; orderId: string; email: string }
  | { valid: false; expired: boolean }
> {
  try {
    const { payload } = await jwtVerify(token, getDownloadSecret(), {
      algorithms: ["HS256"],
    });
    if (
      payload.purpose !== "guest_order_access" ||
      typeof payload.orderId !== "string" ||
      typeof payload.email !== "string"
    ) {
      return { valid: false, expired: false };
    }
    return {
      valid: true,
      orderId: payload.orderId,
      email: payload.email.toLowerCase(),
    };
  } catch (err) {
    if (err instanceof joseErrors.JWTExpired) {
      return { valid: false, expired: true };
    }
    return { valid: false, expired: false };
  }
}

export interface FileDownloadTokenPayload {
  orderId: string;
  productId: string;
  fileId: string;
  email: string;
}

export async function signFileDownloadToken(
  data: FileDownloadTokenPayload
): Promise<string> {
  const { DOWNLOAD_LINK_EXPIRES_MINUTES } = requireDownloadEnv();
  return new SignJWT({
    purpose: "file_download",
    orderId: data.orderId,
    productId: data.productId,
    fileId: data.fileId,
    email: data.email.toLowerCase().trim(),
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${DOWNLOAD_LINK_EXPIRES_MINUTES}m`)
    .sign(getDownloadSecret());
}

export async function verifyFileDownloadToken(
  token: string
): Promise<FileDownloadTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getDownloadSecret(), {
      algorithms: ["HS256"],
    });
    if (
      payload.purpose !== "file_download" ||
      typeof payload.orderId !== "string" ||
      typeof payload.productId !== "string" ||
      typeof payload.fileId !== "string" ||
      typeof payload.email !== "string"
    ) {
      return null;
    }
    return {
      orderId: payload.orderId,
      productId: payload.productId,
      fileId: payload.fileId,
      email: payload.email.toLowerCase(),
    };
  } catch {
    return null;
  }
}
