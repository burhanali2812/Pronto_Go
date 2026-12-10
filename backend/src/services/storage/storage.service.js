// Storage facade used by business services. Swapping providers only changes this folder.
import { env } from "../../config/env.js";
import { destroyAsset, signedDownloadUrl, uploadBuffer } from "./cloudinary.service.js";

export async function storePrivateImage(buffer, { subfolder, tags }) {
  const result = await uploadBuffer(buffer, {
    folder: `${env.CLOUDINARY_FOLDER}/${subfolder}`,
    type: "authenticated",
    tags,
  });
  return {
    publicId: result.public_id,
    version: result.version,
    format: result.format,
    resourceType: result.resource_type,
    deliveryType: result.type,
    bytes: result.bytes,
    width: result.width ?? null,
    height: result.height ?? null,
  };
}

// Public images (shop catalog): meant to be seen by everyone, delivered from the Cloudinary CDN.
export async function storePublicImage(buffer, { subfolder, tags }) {
  const result = await uploadBuffer(buffer, { folder: `${env.CLOUDINARY_FOLDER}/${subfolder}`, type: "upload", tags });
  return { publicId: result.public_id, url: result.secure_url, deliveryType: "upload" };
}

export async function deleteStoredImage(file) {
  try {
    await destroyAsset(file.publicId, { type: file.deliveryType });
  } catch (error) {
    // An orphaned file is better than failing the user's action; log for cleanup.
    console.error("Failed to delete stored image", file.publicId, error.message);
  }
}

// Fetches a private image so the backend can stream it to an authorized user.
export async function fetchPrivateImage(file) {
  const url = signedDownloadUrl(file.publicId, file.format, { type: file.deliveryType });
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Storage fetch failed with ${response.status}`);
  return {
    contentType: response.headers.get("content-type") || `image/${file.format}`,
    buffer: Buffer.from(await response.arrayBuffer()),
  };
}
