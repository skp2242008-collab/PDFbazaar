import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db/mongoose";
import { Order } from "@/lib/models/Order";
import { resendLinkSchema } from "@/lib/validators";
import { signGuestAccessToken } from "@/lib/downloads/tokens";
import { sendGuestOrderLinksEmail } from "@/lib/email/mailer";
import {
  getPublicSiteMeta,
  isEmailConfigured,
  requireDownloadEnv,
} from "@/lib/env";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { AppError, jsonError } from "@/lib/errors";

const GENERIC_RESEND_MESSAGE =
  "If paid orders exist for this email address, fresh download links have been sent to your inbox.";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const body = await req.json();
    const { email } = resendLinkSchema.parse(body);
    const normalizedEmail = email.toLowerCase().trim();

    // Rate-limit both by IP and by email to prevent spam/abuse
    const ipLimit = checkRateLimit(`resend:ip:${ip}`, 5, 10 * 60_000);
    const emailLimit = checkRateLimit(
      `resend:email:${normalizedEmail}`,
      3,
      15 * 60_000
    );

    if (!ipLimit.allowed || !emailLimit.allowed) {
      throw new AppError(
        "Too many resend requests. Please try again in a few minutes.",
        429,
        "RATE_LIMITED"
      );
    }

    await connectDB();

    const paidOrders = await Order.find({
      email: normalizedEmail,
      status: "successful",
    })
      .sort({ createdAt: -1 })
      .limit(15)
      .select("orderId totalAmount createdAt")
      .lean();

    if (paidOrders.length > 0 && isEmailConfigured()) {
      const { GUEST_ACCESS_LINK_EXPIRES_DAYS } = requireDownloadEnv();
      const { appUrl } = getPublicSiteMeta();
      const baseUrl = appUrl.replace(/\/$/, "");

      const ordersWithLinks = await Promise.all(
        paidOrders.map(async (o) => {
          const token = await signGuestAccessToken(o.orderId, normalizedEmail);
          return {
            orderId: o.orderId,
            totalAmount: o.totalAmount,
            createdAt: new Date(o.createdAt),
            accessUrl: `${baseUrl}/orders/guest?token=${encodeURIComponent(token)}`,
          };
        })
      );

      await sendGuestOrderLinksEmail({
        to: normalizedEmail,
        orders: ordersWithLinks,
        expiresDays: GUEST_ACCESS_LINK_EXPIRES_DAYS,
      });
    }

    return NextResponse.json({
      ok: true,
      message: GENERIC_RESEND_MESSAGE,
    });
  } catch (err) {
    return jsonError(err);
  }
}
