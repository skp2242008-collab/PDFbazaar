import { AppError } from "@/lib/errors";
import { getEnv } from "@/lib/env";
import { getFileExtension } from "@/lib/utils";

export const ALLOWED_PREVIEW_EXTENSIONS = new Set([
  "jpg",
  "jpeg",
  "png",
  "webp",
]);

export const ALLOWED_PREVIEW_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "application/octet-stream",
]);

export const CONTENT_FILE_RULES: Record<string, string[]> = {
  pdf: ["application/pdf", "application/x-pdf", "application/octet-stream"],
  ppt: ["application/vnd.ms-powerpoint", "application/octet-stream"],
  pptx: [
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "application/octet-stream",
    "application/zip",
  ],
  txt: ["text/plain", "application/octet-stream"],
  xls: ["application/vnd.ms-excel", "application/octet-stream"],
  xlsx: [
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/octet-stream",
    "application/zip",
  ],
  doc: ["application/msword", "application/octet-stream"],
  docx: [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/octet-stream",
    "application/zip",
  ],
  jpg: ["image/jpeg", "image/jpg", "application/octet-stream"],
  jpeg: ["image/jpeg", "image/jpg", "application/octet-stream"],
  png: ["image/png", "application/octet-stream"],
  csv: [
    "text/csv",
    "application/csv",
    "text/plain",
    "application/vnd.ms-excel",
    "application/octet-stream",
  ],
  md: ["text/markdown", "text/x-markdown", "text/plain", "application/octet-stream"],
  zip: [
    "application/zip",
    "application/x-zip-compressed",
    "application/octet-stream",
  ],
};

function hasZipSignature(buf: Buffer): boolean {
  return (
    buf.length >= 4 &&
    buf[0] === 0x50 &&
    buf[1] === 0x4b &&
    (buf[2] === 0x03 || buf[2] === 0x05 || buf[2] === 0x07)
  );
}

function hasOleSignature(buf: Buffer): boolean {
  return (
    buf.length >= 8 &&
    buf[0] === 0xd0 &&
    buf[1] === 0xcf &&
    buf[2] === 0x11 &&
    buf[3] === 0xe0
  );
}

function hasPdfSignature(buf: Buffer): boolean {
  return buf.length >= 5 && buf.subarray(0, 5).toString("ascii") === "%PDF-";
}

function hasJpegSignature(buf: Buffer): boolean {
  return (
    buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff
  );
}

function hasPngSignature(buf: Buffer): boolean {
  return (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  );
}

function hasWebpSignature(buf: Buffer): boolean {
  return (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  );
}

function looksLikePlainText(buf: Buffer): boolean {
  if (buf.length === 0) return false;
  // Reject executable MZ or ELF headers and NUL bytes
  if (buf.length >= 2 && buf[0] === 0x4d && buf[1] === 0x5a) return false;
  const sample = buf.subarray(0, Math.min(buf.length, 4096));
  for (let i = 0; i < sample.length; i += 1) {
    if (sample[i] === 0x00) return false;
  }
  return true;
}

function verifyMagicBytes(ext: string, buf: Buffer): boolean {
  switch (ext) {
    case "pdf":
      return hasPdfSignature(buf);
    case "pptx":
    case "xlsx":
    case "docx":
    case "zip":
      return hasZipSignature(buf);
    case "ppt":
    case "xls":
    case "doc":
      return hasOleSignature(buf) || hasZipSignature(buf);
    case "jpg":
    case "jpeg":
      return hasJpegSignature(buf);
    case "png":
      return hasPngSignature(buf);
    case "webp":
      return hasWebpSignature(buf);
    case "txt":
    case "csv":
    case "md":
      return looksLikePlainText(buf);
    default:
      return false;
  }
}

export function validatePreviewImage(
  fileName: string,
  mimeType: string,
  buffer: Buffer
) {
  const { MAX_FILE_SIZE_MB } = getEnv();
  const maxBytes = MAX_FILE_SIZE_MB * 1024 * 1024;
  if (buffer.length === 0 || buffer.length > maxBytes) {
    throw new AppError(
      `Preview image size must be between 1 byte and ${MAX_FILE_SIZE_MB} MB`,
      400,
      "FILE_SIZE_INVALID"
    );
  }

  const ext = getFileExtension(fileName);
  if (!ALLOWED_PREVIEW_EXTENSIONS.has(ext)) {
    throw new AppError(
      `Unsupported preview image extension ".${ext}". Allowed: jpg, jpeg, png, webp`,
      400,
      "INVALID_FILE_TYPE"
    );
  }

  const normalizedMime = (mimeType || "application/octet-stream").toLowerCase();
  if (!ALLOWED_PREVIEW_MIMES.has(normalizedMime)) {
    throw new AppError(
      `Unsupported preview image MIME type "${mimeType}"`,
      400,
      "INVALID_MIME_TYPE"
    );
  }

  if (!verifyMagicBytes(ext, buffer)) {
    throw new AppError(
      `File contents do not match preview image extension ".${ext}"`,
      400,
      "INVALID_FILE_SIGNATURE"
    );
  }

  const resolvedMime =
    normalizedMime === "application/octet-stream" || normalizedMime === "image/jpg"
      ? ext === "png"
        ? "image/png"
        : ext === "webp"
          ? "image/webp"
          : "image/jpeg"
      : normalizedMime;

  return { ext, mimeType: resolvedMime };
}

export function validateContentFile(
  fileName: string,
  mimeType: string,
  buffer: Buffer
) {
  const { MAX_FILE_SIZE_MB } = getEnv();
  const maxBytes = MAX_FILE_SIZE_MB * 1024 * 1024;
  if (buffer.length === 0 || buffer.length > maxBytes) {
    throw new AppError(
      `Content file size must be between 1 byte and ${MAX_FILE_SIZE_MB} MB`,
      400,
      "FILE_SIZE_INVALID"
    );
  }

  const ext = getFileExtension(fileName);
  const allowedMimes = CONTENT_FILE_RULES[ext];
  if (!allowedMimes) {
    throw new AppError(
      `Unsupported downloadable file extension ".${ext}". Allowed: ${Object.keys(CONTENT_FILE_RULES).join(", ")}`,
      400,
      "INVALID_FILE_TYPE"
    );
  }

  const normalizedMime = (mimeType || "application/octet-stream").toLowerCase();
  if (!allowedMimes.includes(normalizedMime)) {
    throw new AppError(
      `Invalid MIME type "${normalizedMime}" for ".${ext}" file`,
      400,
      "INVALID_MIME_TYPE"
    );
  }

  if (!verifyMagicBytes(ext, buffer)) {
    throw new AppError(
      `File signature verification failed for ".${ext}"`,
      400,
      "INVALID_FILE_SIGNATURE"
    );
  }

  return { ext, mimeType: normalizedMime };
}
