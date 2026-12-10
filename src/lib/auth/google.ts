import crypto from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { getEnv } from "@/lib/env";

export const OAUTH_STATE_COOKIE = "pdfbazaar_oauth_state";

interface OAuthStatePayload {
  state: string;
  codeVerifier: string;
  next: string;
}

function getSecretKey(): Uint8Array {
  return new TextEncoder().encode(getEnv().JWT_SECRET);
}

export function sanitizeNextPath(raw: string | null | undefined): string {
  if (!raw) return "/";
  if (!raw.startsWith("/") || raw.startsWith("//")) return "/";
  return raw;
}

export function generatePkcePair() {
  const codeVerifier = crypto.randomBytes(32).toString("base64url");
  const codeChallenge = crypto
    .createHash("sha256")
    .update(codeVerifier)
    .digest("base64url");
  const state = crypto.randomBytes(24).toString("base64url");
  return { codeVerifier, codeChallenge, state };
}

export async function signOAuthStateCookie(
  payload: OAuthStatePayload
): Promise<string> {
  return new SignJWT({ ...payload, purpose: "oauth_state" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("10m")
    .sign(getSecretKey());
}

export async function verifyOAuthStateCookie(
  token: string
): Promise<OAuthStatePayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      algorithms: ["HS256"],
    });
    if (
      payload.purpose !== "oauth_state" ||
      typeof payload.state !== "string" ||
      typeof payload.codeVerifier !== "string" ||
      typeof payload.next !== "string"
    ) {
      return null;
    }
    return {
      state: payload.state,
      codeVerifier: payload.codeVerifier,
      next: sanitizeNextPath(payload.next),
    };
  } catch {
    return null;
  }
}

export function buildGoogleAuthUrl(
  state: string,
  codeChallenge: string
): string {
  const env = getEnv();
  const params = new URLSearchParams({
    client_id: env.GOOGLE_ID,
    redirect_uri: env.GOOGLE_REDIRECT_URI,
    response_type: "code",
    scope: "openid email profile",
    state,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
    access_type: "online",
    prompt: "select_account",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export interface GoogleUserInfo {
  sub: string;
  email: string;
  email_verified: boolean;
  name: string;
  picture?: string;
}

export async function exchangeGoogleCode(
  code: string,
  codeVerifier: string
): Promise<GoogleUserInfo> {
  const env = getEnv();
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_ID,
      client_secret: env.GOOGLE_SECRET,
      redirect_uri: env.GOOGLE_REDIRECT_URI,
      grant_type: "authorization_code",
      code_verifier: codeVerifier,
    }),
  });

  if (!tokenRes.ok) {
    const text = await tokenRes.text();
    throw new Error(`Google token exchange failed: ${text}`);
  }

  const tokenData = (await tokenRes.json()) as { access_token?: string };
  if (!tokenData.access_token) {
    throw new Error("Google access_token missing in token response");
  }

  const profileRes = await fetch(
    "https://www.googleapis.com/oauth2/v3/userinfo",
    {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    }
  );

  if (!profileRes.ok) {
    throw new Error("Failed to fetch Google user profile");
  }

  const profile = (await profileRes.json()) as GoogleUserInfo;
  if (!profile.email || !profile.email_verified || !profile.sub) {
    throw new Error("Google account must have a verified email address");
  }

  return profile;
}
