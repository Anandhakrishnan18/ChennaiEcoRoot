import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ALLOWED_MIME_TYPES = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB

export function getPhotoStorageDir() {
  return path.resolve(
    process.cwd(),
    process.env.COMMUNITY_PHOTO_DIR || path.join("data", "community-photos")
  );
}

export function validatePhotoFile({ mimeType, sizeBytes }) {
  const ext = ALLOWED_MIME_TYPES.get(String(mimeType || "").toLowerCase());
  if (!ext) {
    return {
      valid: false,
      error: "Unsupported image format. Allowed types: JPEG, PNG, WebP.",
    };
  }
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_PHOTO_BYTES) {
    return {
      valid: false,
      error: "Image size must be between 1 byte and 5 MB.",
    };
  }
  return { valid: true, ext };
}

/**
 * Stores uploaded report image outside database binary columns using
 * a configurable local directory adapter.
 */
export async function saveCommunityReportPhoto({ buffer, mimeType }) {
  const validation = validatePhotoFile({
    mimeType,
    sizeBytes: buffer?.length || 0,
  });

  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const storageDir = getPhotoStorageDir();
  fs.mkdirSync(storageDir, { recursive: true });

  const storageKey = `report-${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${validation.ext}`;
  const fullPath = path.join(storageDir, storageKey);
  fs.writeFileSync(fullPath, buffer);

  return {
    storageKey,
    photoUrl: `/api/community/photos/${storageKey}`,
    mimeType: String(mimeType).toLowerCase(),
    sizeBytes: buffer.length,
  };
}
