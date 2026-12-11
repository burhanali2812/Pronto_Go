// Provider view of broadcast requests. Respond/skip/offers come in Phase 7.
import { findProviderByUserId, setDescriptionLanguage } from "../repositories/provider.repository.js";
import { findRecipient, findRequestOwner, listOpenRequestsForProvider, markViewed } from "../repositories/broadcast.repository.js";
import { findActiveReservation, findLatestOffer } from "../repositories/offer.repository.js";
import { getOfferOptions } from "./offer.service.js";
import { toProviderJobView } from "./job.service.js";
import { findJobForRequest } from "../repositories/job.repository.js";
import { descriptionFor } from "./language/description.service.js";
import { notifyCustomer } from "./matching/broadcast.service.js";
import { httpError } from "../utils/httpError.js";
import { serviceList } from "../utils/requestServices.js";

const imageUrl = (id) => `/api/requests/images/${id}/file`;

// Providers see the city and approximate distance only, never the exact address (before acceptance).
export function toProviderRequest(rec, language, providerId, now = new Date()) {
  const r = rec.request;
  const isOpen = r.status === "SEARCHING" && !rec.broadcast.endedAt && rec.broadcast.endsAt > now && !rec.skippedAt;
  const pendingOffer = r.offers?.[0] ?? null;
  return {
    requestId: r.id,
    category: r.category,
    service: r.service,
    services: serviceList(r),
    language,
    description: descriptionFor(r, language),
    descriptions: { original: r.description, urdu: r.descriptionUrdu, roman: r.descriptionRoman },
    usedVoice: r.usedVoice,
    city: r.city,
    distanceKm: Math.round(rec.distanceKm * 10) / 10,
    preferredTime: r.preferredTime,
    preferredAt: r.preferredAt,
    images: r.images.map((i) => ({ id: i.id, url: imageUrl(i.id), width: i.width, height: i.height })),
    notifiedAt: rec.notifiedAt,
    viewed: Boolean(rec.viewedAt),
    windowEndsAt: rec.broadcast.endsAt,
    isOpen,
    skipped: Boolean(rec.skippedAt),
    pendingOffer: pendingOffer && { id: pendingOffer.id, expiresAt: pendingOffer.expiresAt },
    accepted: r.status === "ACCEPTED" && r.job?.providerId === providerId,
    createdAt: r.createdAt,
  };
}

async function requireProvider(userId) {
  const provider = await findProviderByUserId(userId);
  if (!provider) throw httpError(404, "Business profile not found");
  return provider;
}

export async function listIncomingRequests(userId) {
  const provider = await requireProvider(userId);
  const rows = await listOpenRequestsForProvider(provider.id);
  return { language: provider.descriptionLanguage, requests: rows.map((rec) => toProviderRequest(rec, provider.descriptionLanguage, provider.id)) };
}

// Opening a request counts as "viewed" for the customer's activity panel.
export async function getIncomingRequest(userId, requestId) {
  const provider = await requireProvider(userId);
  const rec = await findRecipient(provider.id, requestId);
  if (!rec) throw httpError(404, "Request not found");
  if (!rec.viewedAt && (await markViewed(provider.id, requestId))) {
    rec.viewedAt = new Date();
    const owner = await findRequestOwner(requestId);
    if (owner) notifyCustomer(owner.customerId, requestId).catch(() => {});
  }
  const [reservation, latestOffer, job] = await Promise.all([
    findActiveReservation(provider.id, requestId),
    findLatestOffer(provider.id, requestId),
    rec.request.status === "ACCEPTED" ? findJobForRequest(requestId) : null,
  ]);
  const card = toProviderRequest(rec, provider.descriptionLanguage, provider.id);
  const myJob = job && job.providerId === provider.id ? toProviderJobView(job) : null;
  return {
    ...card,
    reservation: reservation && { id: reservation.id, status: reservation.status, expiresAt: reservation.expiresAt, worker: { id: reservation.worker.id, fullName: reservation.worker.user.fullName } },
    offer: latestOffer && {
      id: latestOffer.id,
      status: latestOffer.status,
      priceAmount: latestOffer.priceAmount,
      priceType: latestOffer.priceType,
      inspectionFee: latestOffer.inspectionFee,
      arrivalMinutes: latestOffer.arrivalMinutes,
      atPreferredTime: latestOffer.atPreferredTime,
      note: latestOffer.note,
      expiresAt: latestOffer.expiresAt,
      createdAt: latestOffer.createdAt,
      worker: { id: latestOffer.worker.id, fullName: latestOffer.worker.user.fullName },
    },
    // A new offer needs an open window, no pending offer and no hold yet (one active offer at a time).
    canRespond:
      card.isOpen && !card.pendingOffer && !reservation && latestOffer?.status !== "REJECTED" && provider.verificationStatus === "APPROVED",
    // Customer contact and exact address only for the provider whose offer was accepted.
    job: myJob,
    offerOptions: getOfferOptions(),
  };
}

export async function updateMyPreferences(userId, { descriptionLanguage }) {
  await requireProvider(userId);
  await setDescriptionLanguage(userId, descriptionLanguage);
  return { descriptionLanguage };
}
