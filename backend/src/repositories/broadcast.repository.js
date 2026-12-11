import { prisma } from "../config/prisma.js";
import { servicesSelect } from "../utils/requestServices.js";

const KM_PER_DEG_LAT = 111.32;

// Eligible providers for one request (CLAUDE.md §10.3): approved, online, active account, offers every
// requested service, has one active AVAILABLE worker skilled in all of them, inside both the customer's
// radius and the provider's own coverage radius, and not already notified for this request.
export function findEligibleProviders({ requestId, categoryIds, latitude, longitude, radiusKm, limit = 200 }) {
  const n = categoryIds.length;
  const dLat = radiusKm / KM_PER_DEG_LAT;
  const dLng = radiusKm / (KM_PER_DEG_LAT * Math.max(Math.cos((latitude * Math.PI) / 180), 0.01));
  return prisma.$queryRaw`
    SELECT id, user_id AS "userId", distance_km AS "distanceKm" FROM (
      SELECT p.id, p.user_id, p.coverage_radius_km,
        2 * 6371 * asin(sqrt(
          power(sin(radians(p.latitude - ${latitude}) / 2), 2) +
          cos(radians(${latitude})) * cos(radians(p.latitude)) * power(sin(radians(p.longitude - ${longitude}) / 2), 2)
        )) AS distance_km
      FROM provider_profiles p
      JOIN users u ON u.id = p.user_id
      WHERE p.verification_status = 'APPROVED'
        AND p.is_online = true
        AND u.status = 'ACTIVE'
        AND p.latitude BETWEEN ${latitude - dLat} AND ${latitude + dLat}
        AND p.longitude BETWEEN ${longitude - dLng} AND ${longitude + dLng}
        AND (SELECT count(*) FROM provider_categories pc WHERE pc.provider_id = p.id AND pc.category_id = ANY(${categoryIds}::uuid[])) = ${n}::int
        AND EXISTS (
          SELECT 1 FROM workers w
          JOIN users wu ON wu.id = w.user_id
          WHERE w.provider_id = p.id AND w.is_active = true AND w.status = 'AVAILABLE' AND wu.status = 'ACTIVE'
            AND (SELECT count(*) FROM worker_skills ws WHERE ws.worker_id = w.id AND ws.category_id = ANY(${categoryIds}::uuid[])) = ${n}::int
        )
        AND NOT EXISTS (SELECT 1 FROM request_recipients rr WHERE rr.request_id = ${requestId}::uuid AND rr.provider_id = p.id)
    ) candidates
    WHERE distance_km <= ${radiusKm} AND distance_km <= coverage_radius_km
    ORDER BY distance_km
    LIMIT ${limit}`;
}

// Starts round `fromRound + 1` atomically. The conditional update on current_round + status makes
// concurrent starts (double submit, double expand) impossible. Returns null if the request moved on.
export function startRound({ requestId, fromRound, allowedStatuses, radiusKm, responseWindowMinutes, providers }) {
  return prisma.$transaction(async (tx) => {
    const now = new Date();
    const endsAt = new Date(now.getTime() + responseWindowMinutes * 60000);
    const round = fromRound + 1;

    const moved = await tx.serviceRequest.updateMany({
      where: { id: requestId, currentRound: fromRound, status: { in: allowedStatuses } },
      data: { currentRound: round, status: "SEARCHING", radiusKm, searchEndsAt: endsAt },
    });
    if (moved.count !== 1) return null;

    // Close any still-open earlier round (e.g. expanding while round 1 found nobody).
    await tx.requestBroadcast.updateMany({ where: { requestId, endedAt: null }, data: { endedAt: now } });

    const broadcast = await tx.requestBroadcast.create({
      data: { requestId, round, radiusKm, responseWindowMinutes, startedAt: now, endsAt },
    });
    const recipients = await tx.requestRecipient.createManyAndReturn({
      data: providers.map((p) => ({ requestId, broadcastId: broadcast.id, providerId: p.id, distanceKm: Number(p.distanceKm), notifiedAt: now })),
      skipDuplicates: true, // UNIQUE(request_id, provider_id) — never notify a provider twice
      select: { providerId: true },
    });
    await tx.requestBroadcast.update({ where: { id: broadcast.id }, data: { providersNotified: recipients.length } });
    return { broadcast: { ...broadcast, providersNotified: recipients.length }, providerIds: recipients.map((r) => r.providerId) };
  });
}

export function findDueBroadcasts(now = new Date(), take = 100, requestId) {
  return prisma.requestBroadcast.findMany({
    where: { endedAt: null, endsAt: { lte: now }, ...(requestId ? { requestId } : {}) },
    select: { id: true, requestId: true, round: true, request: { select: { customerId: true } } },
    take,
  });
}

// Ends one round. If this is still the current round: with no pending offers the request moves to
// NO_RESPONSE; with pending offers it keeps SEARCHING until they are decided or expire.
export function closeBroadcast(broadcast, now = new Date()) {
  return prisma.$transaction(async (tx) => {
    const ended = await tx.requestBroadcast.updateMany({ where: { id: broadcast.id, endedAt: null }, data: { endedAt: now } });
    if (ended.count !== 1) return false;
    const pending = await tx.providerOffer.count({ where: { requestId: broadcast.requestId, status: "PENDING" } });
    await tx.serviceRequest.updateMany({
      where: { id: broadcast.requestId, currentRound: broadcast.round, status: "SEARCHING" },
      data: pending ? { searchEndsAt: null } : { status: "NO_RESPONSE", searchEndsAt: null },
    });
    return true;
  });
}

export function closeOpenBroadcasts(requestId, now = new Date()) {
  return prisma.requestBroadcast.updateMany({ where: { requestId, endedAt: null }, data: { endedAt: now } });
}

export function listRecipientProviderIds(requestId) {
  return prisma.requestRecipient.findMany({ where: { requestId }, select: { providerId: true } }).then((rows) => rows.map((r) => r.providerId));
}

export async function getActivityCounts(requestId) {
  const [notified, viewed, offers] = await Promise.all([
    prisma.requestRecipient.count({ where: { requestId } }),
    prisma.requestRecipient.count({ where: { requestId, viewedAt: { not: null } } }),
    prisma.providerOffer.count({ where: { requestId } }),
  ]);
  return { notified, viewed, offers };
}

export function findCurrentBroadcast(requestId, round) {
  return prisma.requestBroadcast.findUnique({ where: { requestId_round: { requestId, round } } });
}

// ---- provider side ----

// The provider's own pending offer is included so lists can show "Offer sent".
const providerRequestSelect = (providerId) => ({
  id: true,
  distanceKm: true,
  notifiedAt: true,
  viewedAt: true,
  skippedAt: true,
  broadcast: { select: { round: true, endsAt: true, endedAt: true } },
  request: {
    select: {
      id: true,
      status: true,
      currentRound: true,
      description: true,
      descriptionUrdu: true,
      descriptionRoman: true,
      usedVoice: true,
      city: true,
      preferredTime: true,
      preferredAt: true,
      createdAt: true,
      categoryId: true,
      category: { select: { id: true, name: true, slug: true, icon: true } },
      service: { select: { id: true, name: true } },
      categories: servicesSelect,
      images: { orderBy: { sortOrder: "asc" }, select: { id: true, width: true, height: true } },
      offers: { where: { providerId, status: "PENDING" }, select: { id: true, expiresAt: true }, take: 1 },
      job: { select: { providerId: true, status: true } },
    },
  },
});

// Requests still open for this provider (window open, not skipped), plus any with its pending offer.
export function listOpenRequestsForProvider(providerId, now = new Date()) {
  return prisma.requestRecipient.findMany({
    where: {
      providerId,
      OR: [
        { request: { status: "SEARCHING" }, skippedAt: null, broadcast: { endedAt: null, endsAt: { gt: now } } },
        { request: { status: "SEARCHING", offers: { some: { providerId, status: "PENDING" } } } },
        // Accepted: stays listed while the job is active (job screens come in Phase 9).
        { request: { status: "ACCEPTED", job: { providerId, status: { notIn: ["COMPLETED", "PAID", "CANCELLED"] } } } },
      ],
    },
    orderBy: { notifiedAt: "desc" },
    take: 50,
    select: providerRequestSelect(providerId),
  });
}

export function findRequestCategoryIds(requestId) {
  return prisma.requestCategory
    .findMany({ where: { requestId }, orderBy: { position: "asc" }, select: { categoryId: true } })
    .then((rows) => rows.map((r) => r.categoryId));
}

export function findRecipient(providerId, requestId) {
  return prisma.requestRecipient.findUnique({ where: { requestId_providerId: { requestId, providerId } }, select: providerRequestSelect(providerId) });
}

export async function markViewed(providerId, requestId, now = new Date()) {
  const result = await prisma.requestRecipient.updateMany({ where: { requestId, providerId, viewedAt: null }, data: { viewedAt: now } });
  return result.count === 1;
}

export function isRecipient(providerUserId, requestId) {
  return prisma.requestRecipient.count({ where: { requestId, provider: { userId: providerUserId } } }).then((n) => n > 0);
}

export function findRequestOwner(requestId) {
  return prisma.serviceRequest.findUnique({ where: { id: requestId }, select: { customerId: true } });
}
