export type StorageResourceType = "image" | "raw";
export type StorageDeliveryType = "upload" | "private" | "authenticated";

export interface StorageUploadInput {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
  folder: string;
  resourceType: StorageResourceType;
  deliveryType: StorageDeliveryType;
  publicId?: string;
}

export interface StorageUploadResult {
  provider: string;
  storageKey: string;
  resourceType: StorageResourceType;
  deliveryType: StorageDeliveryType;
  publicUrl?: string;
  bytes: number;
  format?: string;
}

export interface StorageDeleteInput {
  storageKey: string;
  resourceType: StorageResourceType;
  deliveryType: StorageDeliveryType;
}

export interface StorageSignedDownloadInput {
  storageKey: string;
  resourceType: StorageResourceType;
  deliveryType: StorageDeliveryType;
  fileName: string;
  expiresInSeconds: number;
}

export interface StorageProvider {
  readonly name: string;
  upload(input: StorageUploadInput): Promise<StorageUploadResult>;
  delete(input: StorageDeleteInput): Promise<void>;
  getSignedDownload(input: StorageSignedDownloadInput): Promise<string>;
}
