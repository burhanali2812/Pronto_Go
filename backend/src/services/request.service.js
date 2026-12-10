import { REQUEST_OPTIONS as O } from "../config/requestOptions.js";
import {
  cancelCustomerRequest,
  countOpenRequests,
  countPendingImages,
  createPendingImage,
  createRequestWithImages,
  deleteImageRow,
  findActiveCategory,
  findActiveServiceInCategory,
  findCustomerRequest,
  findImageById,
  findOrphanImages,
  listCustomerRequests,
} from "../repositories/request.repository.js";
import { countAddressesByUser } from "../repositories/address.repository.js";
import { MAX_ADDRESSES } from "./address.service.js";
import { deleteStoredImage, fetchPrivateImage, storePrivateImage } from "./storage/storage.service.js";
import { isVoiceEnabled } from "./speech/speech.service.js";
import { sanitizeImage } from "../utils/image.js";
import { httpError } from "../utils/httpError.js";

const imageUrl = (id) => `/api/requests/images/${id}/file`;

export function toRequest(r) {
  return {
    id: r.id,
    status: r.status,
    category: r.category,
    service: r.service,
    description: r.description,
    usedVoice: r.usedVoice,
    location: { addressLine: r.addressLine, city: r.city, latitude: r.latitude, longitude: r.longitude },
    radiusKm: r.radiusKm,
    responseWindowMinutes: r.responseWindowMinutes,
    preferredTime: r.preferredTime,
    preferredAt: r.preferredAt,
    images: r.images.map((i) => ({ id: i.id, url: imageUrl(i.id), width: i.width, height: i.height })),
    createdAt: r.createdAt,
  };
}

export function getRequestOptions() {
  return {
    radiusOptionsKm: O.radiusOptionsKm,
    defaultRadiusKm: O.defaultRadiusKm,
    responseWindowOptions: O.responseWindowOptions,
    defaultResponseWindow: O.defaultResponseWindow,
    maxImages: O.maxImages,
    descriptionMin: O.descriptionMin,
    descriptionMax: O.descriptionMax,
    scheduleMinLeadMinutes: O.scheduleMinLeadMinutes,
    scheduleMaxDays: O.scheduleMaxDays,
    voiceEnabled: isVoiceEnabled(),
  };
}

// ---- images (uploaded before the request is submitted) ----

export async function uploadRequestImage(userId, fileBuffer) {
  if ((await countPendingImages(userId)) >= O.maxPendingImages) {
    throw httpError(400, "Too many unsent photos. Remove some or submit your request first.");
  }
  const image = await sanitizeImage(fileBuffer);
  const stored = await storePrivateImage(image, { subfolder: `requests/${userId}`, tags: ["request"] });
  try {
    const row = await createPendingImage(userId, stored);
    return { id: row.id, url: imageUrl(row.id), width: row.width, height: row.height };
  } catch (error) {
    await deleteStoredImage(stored);
    throw error;
  }
}

export async function removePendingImage(userId, imageId) {
  const image = await findImageById(imageId);
  if (!image || image.uploadedById !== userId) throw httpError(404, "Photo not found");
  if (image.requestId) throw httpError(409, "This photo is part of a submitted request");
  await deleteImageRow(image.id);
  await deleteStoredImage(image);
}

// Customer who uploaded it, or admin. Providers get access with broadcast authorization (Phase 7).
export async function getRequestImageFile(imageId, user) {
  const image = await findImageById(imageId);
  const allowed = image && (user.role === "ADMIN" || image.uploadedById === user.id);
  if (!allowed) throw httpError(404, "Photo not found");
  return fetchPrivateImage(image);
}

export async function cleanupOrphanImages() {
  const cutoff = new Date(Date.now() - O.orphanImageMaxAgeHours * 3600000);
  const orphans = await findOrphanImages(cutoff);
  for (const image of orphans) {
    await deleteImageRow(image.id).catch(() => {});
    await deleteStoredImage(image);
  }
  return orphans.length;
}

// ---- requests ----

export async function createRequest(customerId, input) {
  if (!(await findActiveCategory(input.categoryId))) throw httpError(400, "This service is not available", [{ field: "categoryId", message: "Choose a service" }]);
  if (input.serviceId && !(await findActiveServiceInCategory(input.serviceId, input.categoryId))) {
    throw httpError(400, "Choose a problem type from this service", [{ field: "serviceId", message: "Invalid problem type" }]);
  }
  if ((await countOpenRequests(customerId)) >= O.maxOpenRequests) {
    throw httpError(409, `You already have ${O.maxOpenRequests} open requests. Cancel one or wait for it to finish.`);
  }

  const { saveAsLabel, ...location } = input.location;
  let address = null;
  if (saveAsLabel && (await countAddressesByUser(customerId)) < MAX_ADDRESSES) {
    address = { label: saveAsLabel, addressLine: location.addressLine, city: location.city, latitude: location.latitude, longitude: location.longitude };
  }

  const data = {
    customerId,
    categoryId: input.categoryId,
    serviceId: input.serviceId ?? null,
    description: input.description,
    usedVoice: input.usedVoice,
    ...location,
    radiusKm: input.radiusKm,
    responseWindowMinutes: input.responseWindowMinutes,
    preferredTime: input.preferredTime,
    preferredAt: input.preferredTime === "SCHEDULED" ? input.preferredAt : null,
    status: "SUBMITTED",
  };

  try {
    return toRequest(await createRequestWithImages(data, input.imageIds, address));
  } catch (error) {
    if (error.code === "IMAGE_NOT_AVAILABLE") {
      throw httpError(400, "One of your photos is no longer available. Please add it again.", [{ field: "imageIds", message: "Photo not available" }]);
    }
    throw error;
  }
}

export async function listMyRequests(customerId) {
  return (await listCustomerRequests(customerId)).map(toRequest);
}

export async function getMyRequest(customerId, id) {
  const request = await findCustomerRequest(id, customerId);
  if (!request) throw httpError(404, "Request not found");
  return toRequest(request);
}

export async function cancelMyRequest(customerId, id) {
  await getMyRequest(customerId, id);
  if (!(await cancelCustomerRequest(id, customerId))) throw httpError(409, "This request can no longer be cancelled");
  return getMyRequest(customerId, id);
}
