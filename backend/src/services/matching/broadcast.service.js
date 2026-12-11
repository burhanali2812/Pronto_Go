// Matching and broadcasting (CLAUDE.md §10.3–10.5).
import { notifyProvidersOfRequest } from "../notifications/notification.service.js";
import {
  closeBroadcast,
  closeOpenBroadcasts,
  findDueBroadcasts,
  findEligibleProviders,
  findRequestCategoryIds,
  getActivityCounts,
  listRecipientProviderIds,
  startRound,
} from "../../repositories/broadcast.repository.js";
import { closeOffersForRequest } from "../../repositories/offer.repository.js";
import { emitToProviders, emitToUser } from "../../sockets/emitter.js";
import { announceReleased } from "../offerEvents.js";
import { requestCategoryIds } from "../../utils/requestServices.js";

export const EVENTS = {
  requestNew: "request:new", // to providers: a new request is available
  requestClosed: "request:closed", // to providers: remove it from the incoming list
  requestUpdated: "request:updated", // to the customer: status or activity changed
};

export async function notifyCustomer(customerId, requestId) {
  const activity = await getActivityCounts(requestId);
  emitToUser(customerId, EVENTS.requestUpdated, { requestId, activity });
}

// Live notifications must never slow down or fail the HTTP response.
function notifyCustomerInBackground(customerId, requestId) {
  notifyCustomer(customerId, requestId).catch((error) => console.error("Customer notification failed:", error.message));
}

// Finds newly eligible providers and starts the next round. `allowedStatuses` are the request
// statuses the round may start from (SUBMITTED for the first round; NO_RESPONSE/SEARCHING to expand).
async function categoryIdsFor(request) {
  if (request.categories?.length) return requestCategoryIds(request);
  const ids = await findRequestCategoryIds(request.id);
  return ids.length ? ids : [request.categoryId];
}

export async function broadcastRound(request, { radiusKm, allowedStatuses }) {
  const providers = await findEligibleProviders({
    requestId: request.id,
    categoryIds: await categoryIdsFor(request),
    latitude: request.latitude,
    longitude: request.longitude,
    radiusKm,
  });
  const result = await startRound({
    requestId: request.id,
    fromRound: request.currentRound,
    allowedStatuses,
    radiusKm,
    responseWindowMinutes: request.responseWindowMinutes,
    providers,
  });
  if (!result) return null;

  emitToProviders(result.providerIds, EVENTS.requestNew, { requestId: request.id });
  notifyProvidersOfRequest(result.providerIds, request.id); // saved + push; only newly notified providers
  notifyCustomerInBackground(request.customerId, request.id);
  return result.broadcast;
}

// Closes response windows that have ended. Run by the server timer and lazily before reads.
export async function closeDueBroadcasts({ requestId } = {}) {
  const due = await findDueBroadcasts(new Date(), 100, requestId);
  for (const broadcast of due) {
    if (!(await closeBroadcast(broadcast))) continue;
    // No new offers after the window: free workers held for offers that were never sent.
    announceReleased(await closeOffersForRequest(broadcast.requestId, { includeOffers: false }));
    emitToProviders(await listRecipientProviderIds(broadcast.requestId), EVENTS.requestClosed, { requestId: broadcast.requestId });
    await notifyCustomer(broadcast.request.customerId, broadcast.requestId);
  }
  return due.length;
}

// Used when the customer cancels.
export async function stopBroadcasting(requestId, customerId) {
  await closeOpenBroadcasts(requestId);
  announceReleased(await closeOffersForRequest(requestId, { includeOffers: true }));
  listRecipientProviderIds(requestId)
    .then((ids) => emitToProviders(ids, EVENTS.requestClosed, { requestId }))
    .catch((error) => console.error("Provider notification failed:", error.message));
  notifyCustomerInBackground(customerId, requestId);
}
