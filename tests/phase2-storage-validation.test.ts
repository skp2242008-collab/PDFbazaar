import { describe, it, expect, beforeAll } from "vitest";
import {
  validateContentFile,
  validatePreviewImage,
} from "@/lib/storage/file-validation";
import { CloudinaryStorageProvider } from "@/lib/storage/cloudinary";
import { resetEnvCacheForTests } from "@/lib/env";

describe("Phase 2: File validation & Cloudinary signed URL generation", () => {
  beforeAll(() => {
    process.env.MONGO_URI = "mongodb://127.0.0.1:27017/pdfbazaar_test";
    process.env.JWT_SECRET =
      "0123456789abcdef0123456789abcdef0123456789abcdef";
    process.env.GOOGLE_ID = "test-id";
    process.env.GOOGLE_SECRET = "test-secret";
    process.env.Admin_email = "admin@pdfbazaar.com";
    process.env.MAX_FILE_SIZE_MB = "10";
    process.env.CLOUDINARY_CLOUD_NAME = "demo-cloud";
    process.env.CLOUDINARY_API_KEY = "1234567890";
    process.env.CLOUDINARY_API_SECRET = "super-secret-cloudinary-key";
    resetEnvCacheForTests();
  });

  it("validates all supported content file formats with genuine magic bytes", () => {
    const zipMagic = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
    const oleMagic = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    const pdfMagic = Buffer.from("%PDF-1.7\n1 0 obj", "ascii");
    const jpgMagic = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const pngMagic = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);
    const txtBuf = Buffer.from("Study notes chapter 1\n", "utf8");

    expect(validateContentFile("notes.pdf", "application/pdf", pdfMagic).ext).toBe("pdf");
    expect(
      validateContentFile(
        "slides.pptx",
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        zipMagic
      ).ext
    ).toBe("pptx");
    expect(validateContentFile("slides.ppt", "application/vnd.ms-powerpoint", oleMagic).ext).toBe(
      "ppt"
    );
    expect(
      validateContentFile(
        "sheet.xlsx",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        zipMagic
      ).ext
    ).toBe("xlsx");
    expect(validateContentFile("sheet.xls", "application/vnd.ms-excel", oleMagic).ext).toBe("xls");
    expect(
      validateContentFile(
        "doc.docx",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        zipMagic
      ).ext
    ).toBe("docx");
    expect(validateContentFile("doc.doc", "application/msword", oleMagic).ext).toBe("doc");
    expect(validateContentFile("readme.txt", "text/plain", txtBuf).ext).toBe("txt");
    expect(validateContentFile("diagram.jpg", "image/jpeg", jpgMagic).ext).toBe("jpg");
    expect(validateContentFile("chart.png", "image/png", pngMagic).ext).toBe("png");
  });

  it("rejects spoofed extensions, executables, and invalid preview images", () => {
    const exeHeader = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03]);
    expect(() =>
      validateContentFile("malware.pdf", "application/pdf", exeHeader)
    ).toThrow(/signature/i);

    expect(() =>
      validateContentFile("script.exe", "application/octet-stream", exeHeader)
    ).toThrow(/Unsupported downloadable file extension/i);

    expect(() =>
      validatePreviewImage("fake.png", "image/png", exeHeader)
    ).toThrow(/do not match preview image/i);
  });

  it("generates short-lived signed Cloudinary private download URLs for raw files", async () => {
    const provider = new CloudinaryStorageProvider();
    const url = await provider.getSignedDownload({
      storageKey: "pdfbazaar/files/abc123-notes.pdf",
      resourceType: "raw",
      deliveryType: "private",
      fileName: "notes.pdf",
      expiresInSeconds: 900,
    });

    const parsed = new URL(url);
    expect(parsed.pathname).toContain("/raw/download");
    expect(parsed.searchParams.get("public_id")).toBe(
      "pdfbazaar/files/abc123-notes.pdf"
    );
    expect(parsed.searchParams.get("type")).toBe("private");
    expect(parsed.searchParams.get("signature")).toBeTruthy();
    expect(Number(parsed.searchParams.get("expires_at"))).toBeGreaterThan(
      Math.floor(Date.now() / 1000)
    );
  });
});
