import { NextRequest, NextResponse } from "next/server";

const STATE_CHANGING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const WEBHOOK_PREFIX = "/api/webhooks/";

function getAllowedOrigins(req: NextRequest): Set<string> {
  const allowed = new Set<string>();
  allowed.add(req.nextUrl.origin);

  const host = req.headers.get("host");
  if (host) {
    const proto = req.headers.get("x-forwarded-proto") || req.nextUrl.protocol.replace(":", "") || "http";
    allowed.add(`${proto}://${host}`);
  }

  for (const envUrl of [process.env.APP_URL, process.env.CLIENT_URL]) {
    if (envUrl) {
      try {
        allowed.add(new URL(envUrl).origin);
      } catch {
        // Ignore invalid env URL
      }
    }
  }
  return allowed;
}

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (!pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  // Payment gateway webhooks authenticate via HMAC signatures, not browser Origin
  if (pathname.startsWith(WEBHOOK_PREFIX)) {
    return NextResponse.next();
  }

  const origin = req.headers.get("origin");
  const allowedOrigins = getAllowedOrigins(req);

  // Block cross-origin preflight requests
  if (req.method === "OPTIONS") {
    if (origin && !allowedOrigins.has(origin)) {
      return NextResponse.json({ error: "Forbidden origin" }, { status: 403 });
    }
    return new NextResponse(null, {
      status: 204,
      headers: origin
        ? {
            "Access-Control-Allow-Origin": origin,
            "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type",
            Vary: "Origin",
          }
        : undefined,
    });
  }

  // Enforce same-origin on state-changing API calls when browser sends Origin header
  if (STATE_CHANGING_METHODS.has(req.method) && origin) {
    if (!allowedOrigins.has(origin)) {
      return NextResponse.json(
        { error: "Cross-origin request blocked", code: "CORS_FORBIDDEN" },
        { status: 403 }
      );
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/:path*"],
};
