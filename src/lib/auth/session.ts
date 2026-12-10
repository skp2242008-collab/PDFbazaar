import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { getEnv } from "@/lib/env";

export const SESSION_COOKIE_NAME = "pdfbazaar_session";

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  avatar: string;
}

export interface SessionUser extends SessionPayload {
  isAdmin: boolean;
}

function getSecretKey(): Uint8Array {
  return new TextEncoder().encode(getEnv().JWT_SECRET);
}

export function isAdminEmail(email: string): boolean {
  const adminEmail = getEnv().Admin_email.toLowerCase().trim();
  return email.toLowerCase().trim() === adminEmail;
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  const { JWT_EXPIRES_IN } = getEnv();
  return new SignJWT({
    purpose: "session",
    userId: payload.userId,
    email: payload.email.toLowerCase(),
    name: payload.name,
    avatar: payload.avatar,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(JWT_EXPIRES_IN)
    .sign(getSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      algorithms: ["HS256"],
    });
    if (
      payload.purpose !== "session" ||
      typeof payload.userId !== "string" ||
      !/^[a-fA-F0-9]{24}$/.test(payload.userId) ||
      typeof payload.email !== "string" ||
      typeof payload.name !== "string"
    ) {
      return null;
    }

    const email = payload.email.toLowerCase();
    return {
      userId: payload.userId,
      email,
      name: payload.name,
      avatar: typeof payload.avatar === "string" ? payload.avatar : "",
      isAdmin: isAdminEmail(email),
    };
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export function getSessionCookieOptions() {
  const isProd = process.env.NODE_ENV === "production";
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isProd,
    path: "/",
    maxAge: 60 * 60 * 24 * 60, // 60 days
  };
}
