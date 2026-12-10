// Customer side of offers: compare, accept (exactly one job), reject (CLAUDE.md §10.8–10.10).
import { notifyOfferAccepted, notifyOfferRejected } from "./notifications/notification.service.js";
import { JOB_EVENTS } from "./job.service.js";
import {
  OfferError,
  acceptOffer,
  findRecipientProviderIds,
  listPendingOffersForRequest,
  rejectOffer,
  settleRequestIfIdle,
} from "../repositories/offer.repository.js";
import { EVENTS as REQUEST_EVENTS, notifyCustomer } from "./matching/broadcast.service.js";
import { OFFER_EVENTS, announceReleased } from "./offerEvents.js";
import { emitToProviders, emitToUser } from "../sockets/emitter.js";
import { httpError } from "../utils/httpError.js";

export const DECISION_EVENTS = { accepted: "offer:accepted", rejected: "offer:rejected", closed: "offer:closed" };

const MESSAGES = {
  OFFER_NOT_FOUND: [404, "Offer not found"],
  OFFER_NOT_AVAILABLE: [409, "This offer has expired or is no longer available"],
  REQUEST_NOT_OPEN: [409, "This request already has a provider or is no longer open"],
};

function translate(error) {
  if (error instanceof OfferError && MESSAGES[error.code]) return httpError(...MESSAGES[error.code]);
  if (error?.code === "P2002") return httpError(...MESSAGES.REQUEST_NOT_OPEN); // UNIQUE job per request
  return error;
}

const formatArrival = (o) => ({ arrivalMinutes: o.arrivalMinutes, atPreferredTime: o.atPreferredTime });

export function toCustomerOffer(o) {
  return {
    id: o.id,
    provider: { id: o.provider.id, businessName: o.provider.businessName, verified: o.provider.verificationStatus === "APPROVED" },
    distanceKm: o.distanceKm == null ? null : Math.round(o.distanceKm * 10) / 10,
    priceAmount: o.priceAmount,
    priceType: o.priceType,
    inspectionFee: o.inspectionFee,
    ...formatArrival(o),
    note: o.note,
    worker: { fullName: o.worker.user.fullName, experienceYears: o.worker.experienceYears },
    expiresAt: o.expiresAt,
    createdAt: o.createdAt,
  };
}

export async function pendingOffersFor(requestId) {
  return (await listPendingOffersForRequest(requestId)).map(toCustomerOffer);
}

export async function acceptCustomerOffer(customerId, requestId, offerId) {
  let result;
  try {
    result = await acceptOffer({ customerId, requestId, offerId });
  } catch (error) {
    throw translate(error);
  }
  // Notifications never block or fail the acceptance.
  try {
    emitToProviders([result.winner.providerId], DECISION_EVENTS.accepted, { requestId, offerId });
    emitToUser(result.winner.workerUserId, DECISION_EVENTS.accepted, { requestId, offerId });
    emitToUser(result.winner.workerUserId, JOB_EVENTS.assigned, { requestId, jobId: result.job.id });
    for (const closed of result.closedOffers) emitToProviders([closed.providerId], DECISION_EVENTS.closed, { requestId, offerId: closed.id });
    announceReleased(result.released);
    emitToProviders(await findRecipientProviderIds(requestId), REQUEST_EVENTS.requestClosed, { requestId });
    notifyCustomer(customerId, requestId).catch(() => {});
    notifyOfferAccepted(offerId, result.job.id, result.closedOffers.map((c) => c.providerId));
  } catch (error) {
    console.error("Acceptance notifications failed:", error.message);
  }
  return result.job;
}

export async function rejectCustomerOffer(customerId, requestId, offerId) {
  let result;
  try {
    result = await rejectOffer({ customerId, requestId, offerId });
  } catch (error) {
    throw translate(error);
  }
  emitToProviders([result.providerId], DECISION_EVENTS.rejected, { requestId, offerId });
  notifyOfferRejected(offerId);
  announceReleased([result.reservation]);
  await settleRequestIfIdle(requestId).catch(() => {});
  notifyCustomer(customerId, requestId).catch(() => {});
}

export { OFFER_EVENTS };
