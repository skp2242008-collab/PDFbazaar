export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

export function computeDiscountedPrice(
  price: number,
  discountPercent = 0
): number {
  const safePrice = Math.max(0, Number(price) || 0);
  const safeDiscount = Math.min(99, Math.max(0, Number(discountPercent) || 0));
  if (safeDiscount <= 0) return Math.round(safePrice * 100) / 100;
  const discounted = safePrice * (1 - safeDiscount / 100);
  return Math.round(discounted * 100) / 100;
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(
    units.length - 1,
    Math.floor(Math.log(bytes) / Math.log(1024))
  );
  const value = bytes / Math.pow(1024, idx);
  return `${value.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 140) || "file";
}

export function getFileExtension(name: string): string {
  const idx = name.lastIndexOf(".");
  if (idx === -1) return "";
  return name.slice(idx + 1).toLowerCase();
}

export function optimizePreviewUrl(url: string, width = 640): string {
  if (!url || !url.includes("res.cloudinary.com") || !url.includes("/upload/")) {
    return url;
  }
  const marker = "/upload/";
  const idx = url.indexOf(marker);
  const after = url.slice(idx + marker.length);
  if (after.startsWith("f_auto") || after.startsWith("w_")) {
    return url;
  }
  return `${url.slice(0, idx + marker.length)}f_auto,q_auto,w_${width},c_limit/${after}`;
}
