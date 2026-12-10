import sharp from "sharp";
import { httpError } from "./httpError.js";

export const ALLOWED_IMAGE_FORMATS = ["jpeg", "png", "webp"];
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

// Verifies the bytes really are an allowed image (not just the claimed MIME type),
// fixes phone rotation, strips metadata (e.g. GPS) and re-encodes to a bounded JPEG.
export async function sanitizeImage(buffer) {
  let metadata;
  try {
    metadata = await sharp(buffer).metadata();
  } catch {
    throw httpError(400, "This file is not a valid image");
  }
  if (!ALLOWED_IMAGE_FORMATS.includes(metadata.format)) {
    throw httpError(400, "Only JPG, PNG or WebP images are allowed");
  }
  if ((metadata.width ?? 0) < 400 || (metadata.height ?? 0) < 250) {
    throw httpError(400, "Image is too small. Take a clearer, closer photo.");
  }
  return sharp(buffer)
    .rotate()
    .resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 88, mozjpeg: true })
    .toBuffer();
}
