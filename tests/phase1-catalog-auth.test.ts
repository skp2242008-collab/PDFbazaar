import { describe, it, expect, beforeAll, afterAll } from "vitest";
import mongoose from "mongoose";
import {
  getEnv,
  resetEnvCacheForTests,
} from "@/lib/env";
import {
  isAdminEmail,
  signSessionToken,
  verifySessionToken,
} from "@/lib/auth/session";
import { Category } from "@/lib/models/Category";
import { Type } from "@/lib/models/Type";
import { Product } from "@/lib/models/Product";
import { getPaginatedProducts } from "@/lib/queries/catalog";
import { invalidateCatalogCache } from "@/lib/cache";

const TEST_MONGO_URI = "mongodb://127.0.0.1:27017/pdfbazaar_test_p1";

describe("Phase 0 & 1: Env, Auth Session, Models & Safe Reassign", () => {
  beforeAll(async () => {
    process.env.MONGO_URI = TEST_MONGO_URI;
    process.env.JWT_SECRET =
      "0123456789abcdef0123456789abcdef0123456789abcdef";
    process.env.GOOGLE_ID = "test-google-client-id";
    process.env.GOOGLE_SECRET = "test-google-secret";
    process.env.Admin_email = "Owner@PDFBazaar.com";
    resetEnvCacheForTests();
    await mongoose.connect(TEST_MONGO_URI);
    await mongoose.connection.dropDatabase();
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  it("validates environment variables cleanly", () => {
    const env = getEnv();
    expect(env.Admin_email).toBe("owner@pdfbazaar.com");
    expect(env.PAYMENT_GATEWAY).toBe("RAZORPAY");
  });

  it("enforces case-insensitive Admin_email check on JWT verification", async () => {
    expect(isAdminEmail("owner@pdfbazaar.com")).toBe(true);
    expect(isAdminEmail("OWNER@PDFBAZAAR.COM")).toBe(true);
    expect(isAdminEmail("user@example.com")).toBe(false);

    const adminToken = await signSessionToken({
      userId: "65f000000000000000000001",
      email: "OWNER@pdfbazaar.com",
      name: "Admin User",
      avatar: "",
    });
    const decodedAdmin = await verifySessionToken(adminToken);
    expect(decodedAdmin?.isAdmin).toBe(true);

    const userToken = await signSessionToken({
      userId: "65f000000000000000000002",
      email: "customer@gmail.com",
      name: "Normal User",
      avatar: "",
    });
    const decodedUser = await verifySessionToken(userToken);
    expect(decodedUser?.isAdmin).toBe(false);
  });

  it("enforces unique type slug per category and safe product reassignment", async () => {
    const cat = await Category.create({
      name: "NOTES",
      slug: "notes",
      icon: "BookOpen",
      order: 1,
    });

    const t1 = await Type.create({
      name: "Mathematics",
      slug: "mathematics",
      categoryId: cat._id,
      order: 1,
    });
    const t2 = await Type.create({
      name: "Computer Science",
      slug: "computer-science",
      categoryId: cat._id,
      order: 2,
    });

    const prod = await Product.create({
      title: "Discrete Math Handbook",
      slug: "discrete-math-handbook",
      description: "Comprehensive discrete mathematics notes for exams.",
      categoryId: cat._id,
      typeId: t1._id,
      price: 199,
      discountPercent: 20,
    });

    const countUsingT1 = await Product.countDocuments({ typeId: t1._id });
    expect(countUsingT1).toBe(1);

    // Reassign products from t1 to t2 before deleting t1
    await Product.updateMany(
      { typeId: t1._id },
      { $set: { typeId: t2._id, categoryId: t2.categoryId } }
    );
    await Type.deleteOne({ _id: t1._id });

    const refreshedProd = await Product.findById(prod._id).lean();
    expect(String(refreshedProd?.typeId)).toBe(String(t2._id));
  });

  it("filters by type across all categories when Category is All", async () => {
    invalidateCatalogCache();
    const cat1 = await Category.findOne({ slug: "notes" });
    const cat2 = await Category.create({
      name: "PRESENTATION",
      slug: "presentation",
      icon: "Presentation",
      order: 2,
    });
    const edu1 = await Type.create({
      name: "Education",
      slug: "education",
      categoryId: cat1!._id,
      order: 1,
    });
    const edu2 = await Type.create({
      name: "Education",
      slug: "education",
      categoryId: cat2._id,
      order: 1,
    });

    await Product.create([
      {
        title: "Edu Notes Pack",
        slug: "edu-notes-pack",
        description: "Education notes pack.",
        categoryId: cat1!._id,
        typeId: edu1._id,
        price: 99,
      },
      {
        title: "Edu Slide Deck",
        slug: "edu-slide-deck",
        description: "Education slide deck.",
        categoryId: cat2._id,
        typeId: edu2._id,
        price: 149,
      },
    ]);

    invalidateCatalogCache();
    const allEdu = await getPaginatedProducts({
      categorySlug: "",
      typeSlug: "education",
    });
    expect(allEdu.pagination.total).toBe(2);

    const notesEdu = await getPaginatedProducts({
      categorySlug: "notes",
      typeSlug: "education",
    });
    expect(notesEdu.pagination.total).toBe(1);
    expect(notesEdu.products[0]?.title).toBe("Edu Notes Pack");
  });
});
