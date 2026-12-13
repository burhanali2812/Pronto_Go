import { REQUEST_OPTIONS as O } from "../config/requestOptions.js";
import {
  CUSTOMER_CANCELLABLE_REQUEST_STATUSES,
  cancelCustomerRequest,
  countOpenRequests,
  countPendingImages,
  createPendingImage,
  createRequestWithImages,
  deleteImageRow,
  findActiveServiceInCategory,
  findCustomerRequest,
  findImageById,
  findOrphanImages,
  findStaleSubmittedRequests,
  listCustomerRequests,
} from "../repositories/request.repository.js";
import { countAddressesByUser } from "../repositories/address.repository.js";
import { countActiveCategoriesByIds, findCombinableCategoryIds, isCombinationOffered } from "../repositories/category.repository.js";
import { serviceList } from "../utils/requestServices.js";
import { MAX_ADDRESSES } from "./address.service.js";
import { deleteStoredImage, fetchPrivateImage, storePrivateImage } from "./storage/storage.service.js";
import { isVoiceEnabled } from "./speech/speech.service.js";
import { buildDescriptionVersions } from "./language/description.service.js";
import { broadcastRound, closeDueBroadcasts, stopBroadcasting } from "./matching/broadcast.service.js";
import { findCurrentBroadcast, getActivityCounts, isRecipient } from "../repositories/broadcast.repository.js";
import { countOffers } from "../repositories/offer.repository.js";
import { isAssignedWorkerForRequest } from "../repositories/job.repository.js";
import { acceptCustomerOffer, pendingOffersFor, rejectCustomerOffer } from "./customerOffer.service.js";
import { cancelJobByCustomer, customerJobForRequest, decideRevisedPrice } from "./job.service.js";
import { sanitizeImage } from "../utils/image.js";
import { httpError } from "../utils/httpError.js";

const imageUrl = (id) => `/api/requests/images/${id}/file`;

export function toRequest(r) {
  return {
    id: r.id,
    status: r.status,
    category: r.category,
    service: r.service,
    services: serviceList(r),
    description: r.description,
    usedVoice: r.usedVoice,
    location: { addressLine: r.addressLine, city: r.city, latitude: r.latitude, longitude: r.longitude },
    radiusKm: r.radiusKm,
    responseWindowMinutes: r.responseWindowMinutes,
    round: r.currentRound,
    searchEndsAt: r.searchEndsAt,
    preferredTime: r.preferredTime,
    preferredAt: r.preferredAt,
    images: r.images.map((i) => ({ id: i.id, url: imageUrl(i.id), width: i.width, height: i.height })),
    createdAt: r.createdAt,
  };
}

const largerRadiusOptions = (radiusKm) => O.radiusOptionsKm.filter((km) => km > radiusKm);

// Live activity shown to the customer (CLAUDE.md §10.4). Counts come only from persisted records.
// `known` lets callers that just broadcast skip re-reading counts they already have.
async function withActivity(r, known) {
  const [counts, current, offers] = known
    ? [{ notified: known.notified, viewed: known.viewed }, { providersNotified: known.currentRoundNotified }, { received: 0, pending: 0 }]
    : await Promise.all([getActivityCounts(r.id), r.currentRound > 0 ? findCurrentBroadcast(r.id, r.currentRound) : null, countOffers(r.id)]);
  const currentRoundNotified = current?.providersNotified ?? 0;
  const expandOptionsKm = largerRadiusOptions(r.radiusKm);
  const canExpand =
    expandOptionsKm.length > 0 && (r.status === "NO_RESPONSE" || (r.status === "SEARCHING" && currentRoundNotified === 0));
  return {
    ...toRequest(r),
    activity: {
      providersNotified: counts.notified,
      providersViewed: counts.viewed,
      offersReceived: offers.received,
      offersPending: offers.pending,
      currentRoundNotified,
      canExpand,
      expandOptionsKm,
    },
  };
}

// Services that can be added to the customer's current choice (decision 2026-12-12).
export async function getCombinableServices(selectedIds) {
  return { categoryIds: await findCombinableCategoryIds(selectedIds) };
}

export async function getRequestOptions(customerId) {
  return {
    maxActiveRequests: O.maxOpenRequests,
    activeRequests: await countOpenRequests(customerId),
    radiusOptionsKm: O.radiusOptionsKm,
    defaultRadiusKm: O.defaultRadiusKm,
    responseWindowOptions: O.responseWindowOptions,
    defaultResponseWindow: O.defaultResponseWindow,
    maxImages: O.maxImages,
    maxServices: O.maxServicesPerRequest,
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

// Customer who uploaded it, admin, or a provider the request was broadcast to.
export async function getRequestImageFile(imageId, user) {
  const image = await findImageById(imageId);
  let allowed = image && (user.role === "ADMIN" || image.uploadedById === user.id);
  if (image && !allowed && user.role === "PROVIDER" && image.requestId) allowed = await isRecipient(user.id, image.requestId);
  if (image && !allowed && user.role === "WORKER" && image.requestId) allowed = await isAssignedWorkerForRequest(user.id, image.requestId);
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
  const { saveAsLabel, ...location } = input.location;
  const items = (input.services ?? [{ categoryId: input.categoryId, serviceId: input.serviceId }]).map((s) => ({
    categoryId: s.categoryId,
    serviceId: s.serviceId ?? null,
  }));
  const categoryIds = items.map((s) => s.categoryId);
  // Independent checks and the description conversion run in parallel (remote DB latency).
  const [activeCount, problemTypes, offeredTogether, openCount, addressCount, versions] = await Promise.all([
    countActiveCategoriesByIds(categoryIds),
    Promise.all(items.map((s) => (s.serviceId ? findActiveServiceInCategory(s.serviceId, s.categoryId) : true))),
    categoryIds.length > 1 ? isCombinationOffered(categoryIds) : true,
    countOpenRequests(customerId),
    saveAsLabel ? countAddressesByUser(customerId) : 0,
    buildDescriptionVersions(input.description),
  ]);
  if (activeCount !== categoryIds.length) throw httpError(400, "This service is not available", [{ field: "services", message: "Choose a service" }]);
  if (problemTypes.some((t) => !t)) {
    throw httpError(400, "Choose a problem type from this service", [{ field: "serviceId", message: "Invalid problem type" }]);
  }
  if (!offeredTogether) {
    throw httpError(400, "No business offers all of these services together yet. Remove one and send it as a separate request.", [
      { field: "services", message: "These services cannot be combined" },
    ]);
  }
  if (openCount >= O.maxOpenRequests) {
    throw httpError(409, `You can have only ${O.maxOpenRequests} active requests at a time (searching, waiting or in progress). Cancel one or wait until a job is finished.`);
  }

  let address = null;
  if (saveAsLabel && addressCount < MAX_ADDRESSES) {
    address = { label: saveAsLabel, addressLine: location.addressLine, city: location.city, latitude: location.latitude, longitude: location.longitude };
  }

  const data = {
    customerId,
    categoryId: items[0].categoryId,
    serviceId: items[0].serviceId,
    categories: { create: items.map((s, position) => ({ categoryId: s.categoryId, serviceId: s.serviceId, position })) },
    description: input.description,
    ...versions,
    usedVoice: input.usedVoice,
    ...location,
    radiusKm: input.radiusKm,
    responseWindowMinutes: input.responseWindowMinutes,
    preferredTime: input.preferredTime,
    preferredAt: input.preferredTime === "SCHEDULED" ? input.preferredAt : null,
    status: "SUBMITTED",
  };

  let created;
  try {
    created = await createRequestWithImages(data, input.imageIds, address);
  } catch (error) {
    if (error.code === "IMAGE_NOT_AVAILABLE") {
      throw httpError(400, "One of your photos is no longer available. Please add it again.", [{ field: "imageIds", message: "Photo not available" }]);
    }
    throw error;
  }

  // The request is saved even if broadcasting fails; the server timer retries SUBMITTED requests.
  let broadcast = null;
  try {
    broadcast = await broadcastRound(created, { radiusKm: created.radiusKm, allowedStatuses: ["SUBMITTED"] });
  } catch (error) {
    console.error(`Broadcast failed for request ${created.id}:`, error.message);
  }
  if (!broadcast) return withActivity(created, { notified: 0, viewed: 0, currentRoundNotified: 0 });
  const searching = { ...created, status: "SEARCHING", currentRound: broadcast.round, radiusKm: broadcast.radiusKm, searchEndsAt: broadcast.endsAt };
  const n = broadcast.providersNotified;
  return withActivity(searching, { notified: n, viewed: 0, currentRoundNotified: n });
}

// Radius expansion (CLAUDE.md §10.5): same request, new round, new window, only new providers.
export async function expandMyRequest(customerId, id, radiusKm) {
  await closeDueBroadcasts({ requestId: id });
  const request = await findCustomerRequest(id, customerId);
  if (!request) throw httpError(404, "Request not found");
  const { activity } = await withActivity(request);
  if (!activity.canExpand) throw httpError(409, "The search area can't be widened right now");
  // An expired request becomes active again, so it must fit within the active-request limit.
  if (request.status === "NO_RESPONSE" && (await countOpenRequests(customerId)) >= O.maxOpenRequests) {
    throw httpError(409, `You can have only ${O.maxOpenRequests} active requests at a time. Cancel one or wait until a job is finished.`);
  }
  if (!activity.expandOptionsKm.includes(radiusKm)) {
    throw httpError(400, "Choose a larger search area", [{ field: "radiusKm", message: `Choose one of ${activity.expandOptionsKm.join(", ")} km` }]);
  }
  const broadcast = await broadcastRound(request, { radiusKm, allowedStatuses: ["NO_RESPONSE", "SEARCHING"] });
  if (!broadcast) throw httpError(409, "This request changed. Please refresh and try again.");
  return getMyRequest(customerId, id);
}

// Server timer: retry first broadcasts that failed when the request was submitted.
export async function retryStaleSubmittedRequests() {
  const stale = await findStaleSubmittedRequests(new Date(Date.now() - 30000));
  for (const request of stale) {
    await broadcastRound(request, { radiusKm: request.radiusKm, allowedStatuses: ["SUBMITTED"] }).catch((error) =>
      console.error(`Broadcast retry failed for request ${request.id}:`, error.message),
    );
  }
  return stale.length;
}

export async function listMyRequests(customerId) {
  return (await listCustomerRequests(customerId)).map(toRequest);
}

// Detail view: activity, pending offers to compare, and the job once an offer is accepted.
export async function getMyRequest(customerId, id) {
  await closeDueBroadcasts({ requestId: id });
  const request = await findCustomerRequest(id, customerId);
  if (!request) throw httpError(404, "Request not found");
  const [view, offers, job] = await Promise.all([
    withActivity(request),
    request.status === "SEARCHING" ? pendingOffersFor(id) : [],
    ["ACCEPTED", "COMPLETED", "CANCELLED"].includes(request.status) ? customerJobForRequest(id) : null, // cancelled: may have a cancelled job
  ]);
  // Cancel: before an offer is accepted, or after it until the worker sets off.
  const canCancel = CUSTOMER_CANCELLABLE_REQUEST_STATUSES.includes(request.status) || Boolean(request.status === "ACCEPTED" && job?.canCancel);
  return { ...view, offers, job, canCancel };
}

export async function acceptMyOffer(customerId, requestId, offerId) {
  await acceptCustomerOffer(customerId, requestId, offerId);
  return getMyRequest(customerId, requestId);
}

export async function rejectMyOffer(customerId, requestId, offerId) {
  await rejectCustomerOffer(customerId, requestId, offerId);
  return getMyRequest(customerId, requestId);
}

// Revised price after inspection: approve → work continues at the new price; reject → inspection only.
export async function decideMyRevisedPrice(customerId, requestId, approve) {
  await decideRevisedPrice(customerId, requestId, approve);
  return getMyRequest(customerId, requestId);
}

export async function cancelMyRequest(customerId, id, { note } = {}) {
  const request = await findCustomerRequest(id, customerId);
  if (!request) throw httpError(404, "Request not found");
  if (request.status === "ACCEPTED") {
    await cancelJobByCustomer(customerId, id, note);
    return getMyRequest(customerId, id);
  }
  if (!(await cancelCustomerRequest(id, customerId))) throw httpError(409, "This request can no longer be cancelled");
  await stopBroadcasting(id, customerId);
  return getMyRequest(customerId, id);
}
