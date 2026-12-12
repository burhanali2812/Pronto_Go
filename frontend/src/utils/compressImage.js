// Shrinks photos in the browser before upload: smaller files upload much faster on mobile data.
// The server still checks, rotates and re-encodes every image, so this is only a speed-up.
const PRESETS = {
  photo: { maxSide: 1600, quality: 0.8 }, // problem, job, shop and catalog photos
  document: { maxSide: 2200, quality: 0.9 }, // CNIC and bills: keep text sharp for OCR
};

// Phone photos are often 5-15 MB; anything up to this size is accepted and compressed.
export const MAX_ORIGINAL_BYTES = 20 * 1024 * 1024;

export async function compressImage(file, preset = "photo") {
  const { maxSide, quality } = PRESETS[preset] ?? PRESETS.photo;
  if (!(file instanceof Blob) || !file.type.startsWith("image/") || typeof createImageBitmap !== "function") return file;

  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file; // the browser cannot decode it; let the server decide
  }
  try {
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    // Already small enough: don't re-encode (avoids quality loss for no gain).
    if (scale === 1 && file.size <= 500 * 1024) return file;

    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff"; // transparent PNG areas become white, not black
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], `${file.name.replace(/\.[^.]+$/, "") || "photo"}.jpg`, { type: "image/jpeg" });
  } catch {
    return file;
  } finally {
    bitmap.close?.();
  }
}
