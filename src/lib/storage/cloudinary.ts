import { v2 as cloudinary } from "cloudinary";
import crypto from "node:crypto";
import { requireCloudinaryEnv } from "@/lib/env";
import { sanitizeFileName } from "@/lib/utils";
import type {
  StorageDeleteInput,
  StorageProvider,
  StorageSignedDownloadInput,
  StorageUploadInput,
  StorageUploadResult,
} from "@/lib/storage/types";

function configureCloudinary() {
  const env = requireCloudinaryEnv();
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

export class CloudinaryStorageProvider implements StorageProvider {
  readonly name = "CLOUDINARY";

  async upload(input: StorageUploadInput): Promise<StorageUploadResult> {
    configureCloudinary();

    const safeName = sanitizeFileName(input.fileName);
    const uniquePrefix = crypto.randomUUID().slice(0, 12);
    const publicId =
      input.publicId ||
      (input.resourceType === "raw"
        ? `${input.folder}/${uniquePrefix}-${safeName}`
        : `${input.folder}/${uniquePrefix}-${safeName.replace(/\.[^.]+$/, "")}`);

    return new Promise<StorageUploadResult>((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          public_id: publicId,
          resource_type: input.resourceType,
          type: input.deliveryType,
          overwrite: false,
          use_filename: false,
          unique_filename: false,
          ...(input.resourceType === "image"
            ? { transformation: [{ quality: "auto", fetch_format: "auto" }] }
            : {}),
        },
        (error, result) => {
          if (error || !result) {
            reject(
              new Error(
                error?.message || "Cloudinary upload returned empty result"
              )
            );
            return;
          }

          resolve({
            provider: this.name,
            storageKey: result.public_id,
            resourceType: input.resourceType,
            deliveryType: input.deliveryType,
            publicUrl:
              input.deliveryType === "upload" ? result.secure_url : undefined,
            bytes: result.bytes ?? input.buffer.length,
            format: result.format,
          });
        }
      );

      uploadStream.end(input.buffer);
    });
  }

  async delete(input: StorageDeleteInput): Promise<void> {
    configureCloudinary();
    await cloudinary.uploader.destroy(input.storageKey, {
      resource_type: input.resourceType,
      type: input.deliveryType,
      invalidate: true,
    });
  }

  async getSignedDownload(input: StorageSignedDownloadInput): Promise<string> {
    configureCloudinary();
    const expiresAt = Math.floor(Date.now() / 1000) + input.expiresInSeconds;

    return cloudinary.utils.private_download_url(input.storageKey, "", {
      resource_type: input.resourceType,
      type: input.deliveryType,
      expires_at: expiresAt,
      attachment: true,
    });
  }
}
