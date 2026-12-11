// Provider responses to broadcast requests: worker reservation, offer, withdrawal, skip, expiry.
import { notifyCustomerOfOffer, notifyOfferExpired } from "./notifications/notification.service.js";
import { OFFER_OPTIONS as O } from "../config/offerOptions.js";
import { findProviderByUserId } from "../repositories/provider.repository.js";
import { findRecipient } from "../repositories/broadcast.repository.js";
import {
  OfferError,
  createOffer,
  expireOffer,
  findActiveReservation,
  findDueOffers,
  findDueReservations,
  findRequestCustomer,
  findWorkerUserId,
  listReservableWorkers,
  releaseReservation,
  reserveWorker,
  settleRequestIfIdle,
  skipRequest,
  withdrawOffer,
} from "../repositories/offer.repository.js";
import { notifyCustomer } from "./matching/broadcast.service.js";
import { OFFER_EVENTS, announceReleased, announceWorker } from "./offerEvents.js";
import { emitToProviders, emitToUser } from "../sockets/emitter.js";
import { httpError } from "../utils/httpError.js";
import { requestCategoryIds } from "../utils/requestServices.js";

const MESSAGES = {
  NOT_RECIPIENT: [404, "Request not found"],
  REQUEST_CLOSED: [409, "This request is no longer open for offers"],
  ALREADY_RESERVED: [409, "You are already preparing an offer for this request"],
  OFFER_PENDING: [409, "You already have an offer waiting for the customer"],
  WORKER_NOT_AVAILABLE: [409, "This worker is no longer available. Choose another worker."],
  RESERVATION_INVALID: [409, "Your worker hold has ended. Choose a worker again."],
  NOT_SCHEDULED: [400, "This customer asked for service as soon as possible. Enter an arrival time."],
  NO_PENDING_OFFER: [409, "There is no offer to withdraw"],
  OFFER_REJECTED: [409, "The customer declined your offer for this request"],
};

function translate(error) {
  if (error instanceof OfferError && MESSAGES[error.code]) return httpError(...MESSAGES[error.code]);
  if (error?.code === "P2002") return httpError(...MESSAGES.ALREADY_RESERVED); // partial unique index race
  return error;
}

async function requireApprovedProvider(userId) {
  const provider = await findProviderByUserId(userId);
  if (!provider) throw httpError(404, "Business profile not found");
  if (provider.verificationStatus !== "APPROVED") throw httpError(403, "Only verified businesses can send offers");
  return provider;
}

function offerEventToCustomer(requestId, event, offerId) {
  findRequestCustomer(requestId)
    .then((owner) => {
      if (!owner) return;
      emitToUser(owner.customerId, event, { requestId, offerId });
      return notifyCustomer(owner.customerId, requestId);
    })
    .catch((error) => console.error("Offer notification failed:", error.message));
}

const OFFER_OPTIONS_PUBLIC = Object.freeze({
  preparationMinutes: O.preparationMinutes,
  decisionSeconds: O.decisionSeconds,
  priceMin: O.priceMin,
  priceMax: O.priceMax,
  arrivalOptions: O.arrivalOptions,
  arrivalMin: O.arrivalMin,
  arrivalMax: O.arrivalMax,
  noteMax: O.noteMax,
  inspectionFeeMax: O.inspectionFeeMax,
});

export function getOfferOptions() {
  return OFFER_OPTIONS_PUBLIC;
}

export async function listWorkersForRequest(userId, requestId) {
  const provider = await requireApprovedProvider(userId);
  const rec = await findRecipient(provider.id, requestId);
  if (!rec) throw httpError(404, "Request not found");
  const workers = await listReservableWorkers(provider.id, requestCategoryIds(rec.request));
  return workers.map((w) => ({ id: w.id, fullName: w.user.fullName, experienceYears: w.experienceYears }));
}

export async function reserveWorkerForRequest(userId, requestId, workerId) {
  const provider = await requireApprovedProvider(userId);
  try {
    await reserveWorker({ providerId: provider.id, requestId, workerId, preparationMinutes: O.preparationMinutes });
  } catch (error) {
    throw translate(error);
  }
  const reservation = await findActiveReservation(provider.id, requestId);
  announceWorker(OFFER_EVENTS.workerReserved, { providerId: provider.id, requestId, workerId, workerUserId: await findWorkerUserId(workerId) });
  return reservation;
}

export async function cancelReservationForRequest(userId, requestId) {
  const provider = await requireApprovedProvider(userId);
  const active = await findActiveReservation(provider.id, requestId);
  if (!active || active.status !== "PREPARING") throw httpError(409, "There is no worker hold to cancel");
  const released = await releaseReservation(active.id, "CANCELLED_BY_PROVIDER", ["PREPARING"]);
  announceReleased([released]);
}

export async function submitOfferForRequest(userId, requestId, input) {
  const provider = await requireApprovedProvider(userId);
  const active = await findActiveReservation(provider.id, requestId);
  if (!active || active.status !== "PREPARING") throw httpError(...MESSAGES.RESERVATION_INVALID);
  let offer;
  try {
    offer = await createOffer({
      providerId: provider.id,
      requestId,
      reservationId: active.id,
      decisionSeconds: O.decisionSeconds,
      data: {
        priceAmount: input.priceAmount,
        arrivalMinutes: input.atPreferredTime ? null : input.arrivalMinutes,
        atPreferredTime: Boolean(input.atPreferredTime),
        note: input.note || null,
        priceType: input.priceType,
        inspectionFee: input.priceType === "ESTIMATE" ? input.inspectionFee : null,
      },
    });
  } catch (error) {
    throw translate(error);
  }
  offerEventToCustomer(requestId, OFFER_EVENTS.submitted, offer.id);
  notifyCustomerOfOffer(offer.id);
  return offer;
}

export async function withdrawOfferForRequest(userId, requestId) {
  const provider = await requireApprovedProvider(userId);
  let result;
  try {
    result = await withdrawOffer(provider.id, requestId);
  } catch (error) {
    throw translate(error);
  }
  announceReleased([result.reservation]);
  offerEventToCustomer(requestId, OFFER_EVENTS.withdrawn, result.offerId);
  await settleAndNotify(requestId);
}

export async function skipRequestForProvider(userId, requestId) {
  const provider = await findProviderByUserId(userId);
  if (!provider) throw httpError(404, "Business profile not found");
  try {
    announceReleased([await skipRequest(provider.id, requestId)]);
  } catch (error) {
    throw translate(error);
  }
}

async function settleAndNotify(requestId) {
  if (await settleRequestIfIdle(requestId)) {
    const owner = await findRequestCustomer(requestId);
    if (owner) await notifyCustomer(owner.customerId, requestId).catch(() => {});
  }
}

// Server timer: expire offers past their 59-second deadline and worker holds past the preparation time.
export async function expireDueOffersAndReservations() {
  let count = 0;
  for (const offer of await findDueOffers()) {
    const released = await expireOffer(offer);
    if (!released) continue;
    count += 1;
    announceReleased([released]);
    emitToProviders([offer.providerId], OFFER_EVENTS.expired, { requestId: offer.requestId, offerId: offer.id });
    offerEventToCustomer(offer.requestId, OFFER_EVENTS.expired, offer.id);
    notifyOfferExpired(offer.id);
    await settleAndNotify(offer.requestId);
  }
  for (const reservation of await findDueReservations()) {
    const released = await releaseReservation(reservation.id, "EXPIRED", ["PREPARING"]);
    if (released) {
      count += 1;
      announceReleased([released]);
    }
  }
  return count;
}
