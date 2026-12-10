import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  OAUTH_STATE_COOKIE,
  buildGoogleAuthUrl,
  generatePkcePair,
  sanitizeNextPath,
  signOAuthStateCookie,
} from "@/lib/auth/google";

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`oauth_init:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Please wait a minute." },
      { status: 429 }
    );
  }
  const next = sanitizeNextPath(req.nextUrl.searchParams.get("next"));
  const { codeVerifier, codeChallenge, state } = generatePkcePair();

  const stateToken = await signOAuthStateCookie({
    state,
    codeVerifier,
    next,
  });

  const authUrl = buildGoogleAuthUrl(state, codeChallenge);
  const res = NextResponse.redirect(authUrl);

  res.cookies.set(OAUTH_STATE_COOKIE, stateToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 10, // 10 minutes
  });

  return res;
}
