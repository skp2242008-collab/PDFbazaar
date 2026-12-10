import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { getStorageProvider } from "@/lib/storage";
import {
  validateContentFile,
  validatePreviewImage,
} from "@/lib/storage/file-validation";
import { getEnv } from "@/lib/env";
import { AppError, jsonError } from "@/lib/errors";

const deleteUploadSchema = z.object({
  storageKey: z.string().trim().min(1),
  resourceType: z.enum(["image", "raw"]),
  deliveryType: z.enum(["upload", "private", "authenticated"]),
});

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();

    const formData = await req.formData();
    const kind = String(formData.get("kind") || "");
    const file = formData.get("file");

    if (!(file instanceof File)) {
      throw new AppError("File is required", 400, "FILE_MISSING");
    }

    if (kind !== "preview" && kind !== "content") {
      throw new AppError(
        'Upload kind must be "preview" or "content"',
        400,
        "INVALID_KIND"
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const storage = getStorageProvider();

    if (kind === "preview") {
      const { mimeType } = validatePreviewImage(file.name, file.type, buffer);
      const result = await storage.upload({
        buffer,
        fileName: file.name,
        mimeType,
        folder: "pdfbazaar/previews",
        resourceType: "image",
        deliveryType: "upload",
      });

      return NextResponse.json(
        {
          kind: "preview",
          publicId: result.storageKey,
          url: result.publicUrl,
          bytes: result.bytes,
          maxPreviewImages: getEnv().MAX_PREVIEW_IMAGES,
        },
        { status: 201 }
      );
    }

    const { mimeType } = validateContentFile(file.name, file.type, buffer);
    const result = await storage.upload({
      buffer,
      fileName: file.name,
      mimeType,
      folder: "pdfbazaar/files",
      resourceType: "raw",
      deliveryType: "private",
    });

    return NextResponse.json(
      {
        kind: "content",
        file: {
          fileName: file.name,
          mimeType,
          size: buffer.length,
          storageProvider: result.provider,
          storageKey: result.storageKey,
          resourceType: result.resourceType,
          deliveryType: result.deliveryType,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await requireAdmin();
    const body = await req.json();
    const data = deleteUploadSchema.parse(body);

    const storage = getStorageProvider();
    await storage.delete({
      storageKey: data.storageKey,
      resourceType: data.resourceType,
      deliveryType: data.deliveryType,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return jsonError(err);
  }
}
