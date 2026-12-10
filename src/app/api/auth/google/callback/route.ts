import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db/mongoose";
import { User } from "@/lib/models/User";
import {
  OAUTH_STATE_COOKIE,
  exchangeGoogleCode,
  verifyOAuthStateCookie,
} from "@/lib/auth/google";
import {
  getSessionCookieOptions,
  signSessionToken,
} from "@/lib/auth/session";
import { getPublicSiteMeta } from "@/lib/env";

export async function GET(req: NextRequest) {
  const { appUrl } = getPublicSiteMeta();
  const errorRedirect = (reason: string) =>
    NextResponse.redirect(
      new URL(`/login?error=${encodeURIComponent(reason)}`, appUrl)
    );

  try {
    const code = req.nextUrl.searchParams.get("code");
    const state = req.nextUrl.searchParams.get("state");
    const oauthError = req.nextUrl.searchParams.get("error");

    if (oauthError) {
      return errorRedirect("google_auth_cancelled");
    }
    if (!code || !state) {
      return errorRedirect("missing_oauth_params");
    }

    const rawStateCookie = req.cookies.get(OAUTH_STATE_COOKIE)?.value;
    if (!rawStateCookie) {
      return errorRedirect("expired_oauth_state");
    }

    const statePayload = await verifyOAuthStateCookie(rawStateCookie);
    if (!statePayload || statePayload.state !== state) {
      return errorRedirect("invalid_oauth_state");
    }

    const profile = await exchangeGoogleCode(code, statePayload.codeVerifier);
    await connectDB();

    const normalizedEmail = profile.email.toLowerCase().trim();
    const user = await User.findOneAndUpdate(
      { email: normalizedEmail },
      {
        $set: {
          name: profile.name || normalizedEmail.split("@")[0],
          email: normalizedEmail,
          googleId: profile.sub,
          avatar: profile.picture || "",
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    const sessionToken = await signSessionToken({
      userId: String(user._id),
      email: user.email,
      name: user.name,
      avatar: user.avatar || "",
    });

    const res = NextResponse.redirect(new URL(statePayload.next, appUrl));
    res.cookies.delete(OAUTH_STATE_COOKIE);
    const cookieOpts = getSessionCookieOptions();
    res.cookies.set(cookieOpts.name, sessionToken, cookieOpts);
    return res;
  } catch (err) {
    console.error("[Google OAuth Callback Error]", err);
    return errorRedirect("oauth_failed");
  }
}
