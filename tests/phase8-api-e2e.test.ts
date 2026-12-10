import { describe, it, expect, beforeAll, afterAll } from "vitest";
import mongoose from "mongoose";
import { NextRequest } from "next/server";
import { resetEnvCacheForTests } from "@/lib/env";
import { signSessionToken } from "@/lib/auth/session";
import { Category } from "@/lib/models/Category";
import { Type } from "@/lib/models/Type";
import { Product } from "@/lib/models/Product";
import { ProductFile } from "@/lib/models/ProductFile";
import { Order } from "@/lib/models/Order";
import { ContactEnquiry } from "@/lib/models/ContactEnquiry";
import { POST as viewPost } from "@/app/api/products/[id]/view/route";
import { POST as contactPost } from "@/app/api/contact/route";
import { POST as resendPost } from "@/app/api/orders/resend-link/route";
import { POST as downloadReqPost } from "@/app/api/downloads/request/route";
import { GET as adminOverviewGet } from "@/app/api/admin/overview/route";
import { GET as adminProductsGet } from "@/app/api/admin/products/route";
import { verifySessionToken } from "@/lib/auth/session";
import { signOAuthStateCookie } from "@/lib/auth/google";
import { safeJsonLdStringify } from "@/lib/seo/metadata";
import { middleware } from "@/middleware";
import { cookies } from "next/headers";

// Mock next/headers cookies() for route handler unit/integration tests
import { vi } from "vitest";
const cookieJar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      cookieJar.has(name) ? { name, value: cookieJar.get(name)! } : undefined,
  }),
}));

const TEST_MONGO_URI = "mongodb://127.0.0.1:27017/pdfbazaar_test_p8";

describe("Phase 8: Route Handler Security, AuthZ, Contact, Views & Downloads", () => {
  let productId = "";
  let fileId = "";
  let otherFileId = "";

  beforeAll(async () => {
    process.env.MONGO_URI = TEST_MONGO_URI;
    process.env.JWT_SECRET =
      "0123456789abcdef0123456789abcdef0123456789abcdef";
    process.env.DOWNLOAD_TOKEN_SECRET =
      "fedcba9876543210fedcba9876543210fedcba9876543210";
    process.env.GOOGLE_ID = "test-id";
    process.env.GOOGLE_SECRET = "test-secret";
    process.env.Admin_email = "Boss@PDFBazaar.com";
    delete process.env.EMAIL_HOST;
    resetEnvCacheForTests();

    await mongoose.connect(TEST_MONGO_URI);
    await mongoose.connection.dropDatabase();

    const cat = await Category.create({
      name: "NOTES",
      slug: "notes",
      icon: "BookOpen",
    });
    const typ = await Type.create({
      name: "Mathematics",
      slug: "mathematics",
      categoryId: cat._id,
    });
    const prod = await Product.create({
      title: "Linear Algebra Notes",
      slug: "linear-algebra-notes",
      description: "Full linear algebra notes.",
      categoryId: cat._id,
      typeId: typ._id,
      price: 150,
    });
    const otherProd = await Product.create({
      title: "Other Notes",
      slug: "other-notes",
      description: "Other notes.",
      categoryId: cat._id,
      typeId: typ._id,
      price: 100,
    });

    const f1 = await ProductFile.create({
      productId: prod._id,
      fileName: "linalg.pdf",
      mimeType: "application/pdf",
      size: 1024,
      storageProvider: "CLOUDINARY",
      storageKey: "pdfbazaar/files/linalg.pdf",
      resourceType: "raw",
      deliveryType: "private",
    });
    const f2 = await ProductFile.create({
      productId: otherProd._id,
      fileName: "other.pdf",
      mimeType: "application/pdf",
      size: 1024,
      storageProvider: "CLOUDINARY",
      storageKey: "pdfbazaar/files/other.pdf",
      resourceType: "raw",
      deliveryType: "private",
    });

    productId = String(prod._id);
    fileId = String(f1._id);
    otherFileId = String(f2._id);

    await Order.create([
      {
        orderId: "ORD_PAID_1",
        email: "buyer1@gmail.com",
        items: [
          {
            productId: prod._id,
            title: prod.title,
            slug: prod.slug,
            price: 150,
            discountPercent: 0,
            finalPrice: 150,
            fileNames: ["linalg.pdf"],
          },
        ],
        totalAmount: 150,
        status: "successful",
        gateway: "CASHFREE",
      },
      {
        orderId: "ORD_PENDING_1",
        email: "buyer1@gmail.com",
        items: [
          {
            productId: prod._id,
            title: prod.title,
            slug: prod.slug,
            price: 150,
            discountPercent: 0,
            finalPrice: 150,
            fileNames: ["linalg.pdf"],
          },
        ],
        totalAmount: 150,
        status: "pending",
        gateway: "CASHFREE",
      },
    ]);
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  it("blocks unauthenticated and non-admin requests to admin endpoints", async () => {
    cookieJar.clear();
    const unauthRes = await adminOverviewGet();
    expect(unauthRes.status).toBe(401);

    const normalToken = await signSessionToken({
      userId: "65f000000000000000000010",
      email: "regular@gmail.com",
      name: "Regular",
      avatar: "",
    });
    cookieJar.set("pdfbazaar_session", normalToken);
    const nonAdminRes = await adminOverviewGet();
    expect(nonAdminRes.status).toBe(403);

    const adminToken = await signSessionToken({
      userId: "65f000000000000000000011",
      email: "boss@pdfbazaar.com",
      name: "Admin",
      avatar: "",
    });
    cookieJar.set("pdfbazaar_session", adminToken);
    const adminRes = await adminOverviewGet();
    expect(adminRes.status).toBe(200);
  });

  it("dedupes view counts per viewer and filters bots", async () => {
    const botReq = new NextRequest(
      `http://localhost:3000/api/products/${productId}/view`,
      {
        method: "POST",
        headers: { "user-agent": "Googlebot/2.1" },
      }
    );
    const botRes = await viewPost(botReq, {
      params: Promise.resolve({ id: productId }),
    });
    const botData = (await botRes.json()) as { incremented: boolean };
    expect(botData.incremented).toBe(false);

    const browserReq1 = new NextRequest(
      `http://localhost:3000/api/products/${productId}/view`,
      {
        method: "POST",
        headers: {
          "user-agent": "Mozilla/5.0 Chrome/125.0",
          "x-forwarded-for": "203.0.113.10",
          cookie: "pdfbazaar_vid=viewer_abc123456789",
        },
      }
    );
    const res1 = await viewPost(browserReq1, {
      params: Promise.resolve({ id: productId }),
    });
    const d1 = (await res1.json()) as { incremented: boolean; viewCount: number };
    expect(d1.incremented).toBe(true);
    expect(d1.viewCount).toBe(1);

    const res2 = await viewPost(browserReq1, {
      params: Promise.resolve({ id: productId }),
    });
    const d2 = (await res2.json()) as { incremented: boolean; viewCount: number };
    expect(d2.incremented).toBe(false);
    expect(d2.viewCount).toBe(1);
  });

  it("enforces paid order & ownership checks on download requests", async () => {
    const buyerToken = await signSessionToken({
      userId: "65f000000000000000000022",
      email: "buyer1@gmail.com",
      name: "Buyer",
      avatar: "",
    });
    cookieJar.set("pdfbazaar_session", buyerToken);

    // Pending order blocked
    const pendingRes = await downloadReqPost(
      new NextRequest("http://localhost:3000/api/downloads/request", {
        method: "POST",
        body: JSON.stringify({
          orderId: "ORD_PENDING_1",
          productId,
          fileId,
        }),
      })
    );
    expect(pendingRes.status).toBe(403);

    // Wrong fileId from another product blocked
    const wrongFileRes = await downloadReqPost(
      new NextRequest("http://localhost:3000/api/downloads/request", {
        method: "POST",
        body: JSON.stringify({
          orderId: "ORD_PAID_1",
          productId,
          fileId: otherFileId,
        }),
      })
    );
    expect(wrongFileRes.status).toBe(404);

    // Valid paid order + owner + matching file succeeds
    const okRes = await downloadReqPost(
      new NextRequest("http://localhost:3000/api/downloads/request", {
        method: "POST",
        body: JSON.stringify({
          orderId: "ORD_PAID_1",
          productId,
          fileId,
        }),
      })
    );
    expect(okRes.status).toBe(200);
    const okData = (await okRes.json()) as { downloadUrl: string };
    expect(okData.downloadUrl).toMatch(/^\/api\/downloads\//);

    // Another user cannot access buyer1's order
    const thiefToken = await signSessionToken({
      userId: "65f000000000000000000099",
      email: "thief@gmail.com",
      name: "Thief",
      avatar: "",
    });
    cookieJar.set("pdfbazaar_session", thiefToken);
    const thiefRes = await downloadReqPost(
      new NextRequest("http://localhost:3000/api/downloads/request", {
        method: "POST",
        body: JSON.stringify({
          orderId: "ORD_PAID_1",
          productId,
          fileId,
        }),
      })
    );
    expect(thiefRes.status).toBe(403);
  });

  it("stores contact enquiries and returns non-enumerating resend-link responses", async () => {
    const contactRes = await contactPost(
      new NextRequest("http://localhost:3000/api/contact", {
        method: "POST",
        headers: { "x-forwarded-for": "198.51.100.5" },
        body: JSON.stringify({
          email: "student@example.com",
          message: "Need Class 12 Physics handwritten notes",
        }),
      })
    );
    expect(contactRes.status).toBe(201);
    const saved = await ContactEnquiry.findOne({
      email: "student@example.com",
    }).lean();
    expect(saved?.message).toContain("Physics");

    const r1 = await resendPost(
      new NextRequest("http://localhost:3000/api/orders/resend-link", {
        method: "POST",
        headers: { "x-forwarded-for": "198.51.100.6" },
        body: JSON.stringify({ email: "buyer1@gmail.com" }),
      })
    );
    const r2 = await resendPost(
      new NextRequest("http://localhost:3000/api/orders/resend-link", {
        method: "POST",
        headers: { "x-forwarded-for": "198.51.100.7" },
        body: JSON.stringify({ email: "nobody@example.com" }),
      })
    );
    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    const d1 = (await r1.json()) as { message: string };
    const d2 = (await r2.json()) as { message: string };
    expect(d1.message).toBe(d2.message);
  });

  it("prevents cross-token confusion, JSON-LD XSS, invalid ObjectId CastErrors, and cross-origin CSRF", async () => {
    // 1. Cross-token confusion: OAuth state JWT cannot authenticate a session
    const oauthToken = await signOAuthStateCookie({
      state: "s",
      codeVerifier: "v",
      next: "/admin",
    });
    expect(await verifySessionToken(oauthToken)).toBeNull();

    // 2. JSON-LD XSS escaping
    const jsonLd = safeJsonLdStringify({
      name: "</script><script>alert(1)</script>",
    });
    expect(jsonLd).not.toContain("</script>");
    expect(jsonLd).toContain("\\u003c/script\\u003e");

    // 3. Invalid ObjectId filter rejected with 400 (not 500 CastError)
    const adminToken = await signSessionToken({
      userId: "65f000000000000000000011",
      email: "boss@pdfbazaar.com",
      name: "Admin",
      avatar: "",
    });
    cookieJar.set("pdfbazaar_session", adminToken);
    const badIdRes = await adminProductsGet(
      new NextRequest(
        'http://localhost:3000/api/admin/products?categoryId={"$ne":"1"}'
      )
    );
    expect(badIdRes.status).toBe(400);

    // 4. Middleware blocks cross-origin POST to /api/checkout while allowing webhooks
    const crossOriginReq = new NextRequest(
      "http://localhost:3000/api/checkout",
      {
        method: "POST",
        headers: { origin: "https://evil.example.com" },
      }
    );
    expect(middleware(crossOriginReq).status).toBe(403);

    const webhookReq = new NextRequest(
      "http://localhost:3000/api/webhooks/cashfree",
      {
        method: "POST",
        headers: { origin: "https://sandbox.cashfree.com" },
      }
    );
    expect(middleware(webhookReq).status).toBe(200);
  });
});
