import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db/mongoose";
import { getSessionUser } from "@/lib/auth/session";
import { Product } from "@/lib/models/Product";
import { ProductFile } from "@/lib/models/ProductFile";
import { Order } from "@/lib/models/Order";
import { Payment } from "@/lib/models/Payment";
import { getActivePaymentProvider } from "@/lib/payments";
import { checkoutCreateSchema } from "@/lib/validators";
import { computeDiscountedPrice } from "@/lib/utils";
import { getPublicSiteMeta } from "@/lib/env";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { AppError, jsonError } from "@/lib/errors";
import { SignJWT } from "jose";
import { getEnv } from "@/lib/env";

import { PENDING_ORDER_COOKIE } from "@/lib/payments/constants";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`checkout:${ip}`, 20, 60_000);
    if (!rl.allowed) {
      throw new AppError(
        "Too many checkout requests. Please wait a moment.",
        429,
        "RATE_LIMITED"
      );
    }

    const body = await req.json();
    const data = checkoutCreateSchema.parse(body);

    const sessionUser = await getSessionUser();
    const customerEmail = (sessionUser?.email || data.email || "")
      .toLowerCase()
      .trim();

    if (!customerEmail) {
      throw new AppError(
        "Please enter your email address to continue",
        400,
        "EMAIL_REQUIRED"
      );
    }

    await connectDB();

    const uniqueIds = Array.from(new Set(data.productIds));
    const products = await Product.find({
      _id: { $in: uniqueIds },
      isActive: true,
    })
      .populate("categoryId", "name")
      .populate("typeId", "name")
      .lean();

    if (products.length !== uniqueIds.length) {
      throw new AppError(
        "One or more selected products are no longer available",
        400,
        "PRODUCT_UNAVAILABLE"
      );
    }

    const files = await ProductFile.find({ productId: { $in: uniqueIds } })
      .select("productId fileName")
      .lean();

    const filesByProduct = new Map<string, string[]>();
    for (const f of files) {
      const key = String(f.productId);
      const list = filesByProduct.get(key) ?? [];
      list.push(f.fileName);
      filesByProduct.set(key, list);
    }

    let totalAmount = 0;
    const orderItems = products.map((p) => {
      const finalPrice = computeDiscountedPrice(p.price, p.discountPercent);
      totalAmount += finalPrice;
      const cat = p.categoryId as { name?: string } | null;
      const typ = p.typeId as { name?: string } | null;
      return {
        productId: p._id,
        title: p.title,
        slug: p.slug,
        categoryName: cat?.name || "",
        typeName: typ?.name || "",
        price: p.price,
        discountPercent: p.discountPercent ?? 0,
        finalPrice,
        fileNames: filesByProduct.get(String(p._id)) ?? [],
      };
    });

    totalAmount = Math.round(totalAmount * 100) / 100;
    if (totalAmount < 1) {
      throw new AppError(
        "Order total must be at least ₹1 for online payment",
        400,
        "INVALID_AMOUNT"
      );
    }

    const orderId = `PDFB_${Date.now()}_${crypto.randomBytes(6).toString("hex").toUpperCase()}`;
    const paymentProvider = getActivePaymentProvider();
    const { appUrl } = getPublicSiteMeta();
    const baseUrl = appUrl.replace(/\/$/, "");

    await Order.create({
      orderId,
      ...(sessionUser ? { userId: sessionUser.userId } : {}),
      email: customerEmail,
      items: orderItems,
      totalAmount,
      currency: "INR",
      status: "pending",
      gateway: paymentProvider.name,
    });

    let gatewayOrder;
    try {
      gatewayOrder = await paymentProvider.createOrder({
        orderId,
        amountInInr: totalAmount,
        currency: "INR",
        customerEmail,
        customerName: sessionUser?.name,
        returnUrl: `${baseUrl}/checkout/status?orderId=${encodeURIComponent(orderId)}`,
        notifyUrl: `${baseUrl}/api/webhooks/${paymentProvider.name.toLowerCase()}`,
      });
    } catch (gatewayErr) {
      await Order.deleteOne({ orderId, status: "pending" }).catch(() => {});
      throw gatewayErr;
    }

    await Payment.create({
      orderId,
      gateway: paymentProvider.name,
      gatewayOrderId: gatewayOrder.gatewayOrderId,
      status: "pending",
      rawVerification: {},
    });

    const pendingToken = await new SignJWT({
      purpose: "pending_order",
      orderId,
      email: customerEmail,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("2h")
      .sign(new TextEncoder().encode(getEnv().JWT_SECRET));

    const res = NextResponse.json(
      {
        orderId,
        totalAmount,
        currency: "INR",
        checkout: gatewayOrder,
      },
      { status: 201 }
    );

    res.cookies.set(PENDING_ORDER_COOKIE, pendingToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 2,
    });

    return res;
  } catch (err) {
    return jsonError(err);
  }
}
