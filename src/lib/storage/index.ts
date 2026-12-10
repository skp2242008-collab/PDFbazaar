import { getEnv } from "@/lib/env";
import { CloudinaryStorageProvider } from "@/lib/storage/cloudinary";
import type { StorageProvider } from "@/lib/storage/types";

let cachedProvider: StorageProvider | null = null;

export function getStorageProvider(): StorageProvider {
  if (cachedProvider) return cachedProvider;

  const { STORAGE_PROVIDER } = getEnv();
  switch (STORAGE_PROVIDER) {
    case "CLOUDINARY":
      cachedProvider = new CloudinaryStorageProvider();
      return cachedProvider;
    default:
      throw new Error(`Unsupported storage provider: ${STORAGE_PROVIDER}`);
  }
}
