// Provider view of broadcast requests. Respond/skip/offers come in Phase 7.
import { findProviderByUserId, setDescriptionLanguage } from "../repositories/provider.repository.js";
import { findRecipient, findRequestOwner, listOpenRequestsForProvider, markViewed } from "../repositories/broadcast.repository.js";
import { descriptionFor } from "./language/description.service.js";
import { notifyCustomer } from "./matching/broadcast.service.js";
import { httpError } from "../utils/httpError.js";

const imageUrl = (id) => `/api/requests/images/${id}/file`;

// Providers see the city and approximate distance only, never the exact address (before acceptance).
export function toProviderRequest(rec, language, now = new Date()) {
  const r = rec.request;
  const isOpen = r.status === "SEARCHING" && !rec.broadcast.endedAt && rec.broadcast.endsAt > now;
  return {
    requestId: r.id,
    category: r.category,
    service: r.service,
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
  return { language: provider.descriptionLanguage, requests: rows.map((rec) => toProviderRequest(rec, provider.descriptionLanguage)) };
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
  return toProviderRequest(rec, provider.descriptionLanguage);
}

export async function updateMyPreferences(userId, { descriptionLanguage }) {
  await requireProvider(userId);
  await setDescriptionLanguage(userId, descriptionLanguage);
  return { descriptionLanguage };
}
