import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db/mongoose";
import { ContactEnquiry } from "@/lib/models/ContactEnquiry";
import { contactEnquirySchema } from "@/lib/validators";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { AppError, jsonError } from "@/lib/errors";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`contact:${ip}`, 5, 10 * 60_000);
    if (!rl.allowed) {
      throw new AppError(
        "Too many messages sent. Please wait a few minutes before sending again.",
        429,
        "RATE_LIMITED"
      );
    }

    const body = await req.json();
    const data = contactEnquirySchema.parse(body);

    await connectDB();
    await ContactEnquiry.create({
      email: data.email.toLowerCase().trim(),
      message: data.message,
      isRead: false,
    });

    return NextResponse.json(
      {
        ok: true,
        message: "Thank you! Your message has been received.",
      },
      { status: 201 }
    );
  } catch (err) {
    return jsonError(err);
  }
}
