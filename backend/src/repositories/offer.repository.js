import { prisma } from "../config/prisma.js";

const ACTIVE_RESERVATION = ["PREPARING", "OFFERED"];

export class OfferError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

// The provider may act on a request only while its own broadcast round is open and it has not skipped.
async function assertRequestOpenForProvider(tx, providerId, requestId, now) {
  const recipient = await tx.requestRecipient.findUnique({
    where: { requestId_providerId: { requestId, providerId } },
    select: { skippedAt: true, broadcast: { select: { endsAt: true, endedAt: true } }, request: { select: { status: true, categoryId: true, preferredTime: true } } },
  });
  if (!recipient) throw new OfferError("NOT_RECIPIENT");
  const open = recipient.request.status === "SEARCHING" && !recipient.broadcast.endedAt && recipient.broadcast.endsAt > now && !recipient.skippedAt;
  if (!open) throw new OfferError("REQUEST_CLOSED");
  return recipient.request;
}

// Workers this provider can reserve for a category: active account, active, AVAILABLE, skilled.
export function listReservableWorkers(providerId, categoryId) {
  return prisma.worker.findMany({
    where: { providerId, isActive: true, status: "AVAILABLE", user: { status: "ACTIVE" }, skills: { some: { categoryId } } },
    select: { id: true, experienceYears: true, user: { select: { fullName: true } } },
    orderBy: { createdAt: "asc" },
  });
}

export function findActiveReservation(providerId, requestId) {
  return prisma.workerReservation.findFirst({
    where: { providerId, requestId, status: { in: ACTIVE_RESERVATION } },
    select: { id: true, status: true, expiresAt: true, worker: { select: { id: true, user: { select: { fullName: true } } } } },
  });
}

export function findLatestOffer(providerId, requestId) {
  return prisma.providerOffer.findFirst({
    where: { providerId, requestId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true, status: true, priceAmount: true, arrivalMinutes: true, atPreferredTime: true, note: true, expiresAt: true, createdAt: true,
      worker: { select: { id: true, user: { select: { fullName: true } } } },
    },
  });
}

// AVAILABLE → RESERVED and a PREPARING reservation, atomically. The conditional worker update and the
// partial unique indexes make double reservations impossible even under concurrent requests.
export function reserveWorker({ providerId, requestId, workerId, preparationMinutes }) {
  return prisma.$transaction(async (tx) => {
    const now = new Date();
    const request = await assertRequestOpenForProvider(tx, providerId, requestId, now);
    const existing = await tx.workerReservation.count({ where: { providerId, requestId, status: { in: ACTIVE_RESERVATION } } });
    if (existing) throw new OfferError("ALREADY_RESERVED");
    const pending = await tx.providerOffer.count({ where: { providerId, requestId, status: "PENDING" } });
    if (pending) throw new OfferError("OFFER_PENDING");

    const moved = await tx.worker.updateMany({
      where: { id: workerId, providerId, isActive: true, status: "AVAILABLE", user: { status: "ACTIVE" }, skills: { some: { categoryId: request.categoryId } } },
      data: { status: "RESERVED" },
    });
    if (moved.count !== 1) throw new OfferError("WORKER_NOT_AVAILABLE");

    return tx.workerReservation.create({
      data: { providerId, requestId, workerId, status: "PREPARING", expiresAt: new Date(now.getTime() + preparationMinutes * 60000) },
    });
  });
}

// Releases one reservation (only from the given statuses) and frees its worker.
async function releaseInTx(tx, reservationId, reason, fromStatuses, now) {
  const released = await tx.workerReservation.updateMany({
    where: { id: reservationId, status: { in: fromStatuses } },
    data: { status: "RELEASED", releasedAt: now, releaseReason: reason },
  });
  if (released.count !== 1) return null;
  const reservation = await tx.workerReservation.findUnique({ where: { id: reservationId }, select: { workerId: true, providerId: true, requestId: true, worker: { select: { userId: true } } } });
  await tx.worker.updateMany({ where: { id: reservation.workerId, status: "RESERVED" }, data: { status: "AVAILABLE" } });
  return reservation;
}

export function releaseReservation(reservationId, reason, fromStatuses = ["PREPARING"]) {
  return prisma.$transaction((tx) => releaseInTx(tx, reservationId, reason, fromStatuses, new Date()));
}

// PREPARING → OFFERED and a PENDING offer with its own decision deadline, atomically.
export function createOffer({ providerId, requestId, reservationId, decisionSeconds, data }) {
  return prisma.$transaction(async (tx) => {
    const now = new Date();
    const request = await assertRequestOpenForProvider(tx, providerId, requestId, now);
    if (data.atPreferredTime && request.preferredTime !== "SCHEDULED") throw new OfferError("NOT_SCHEDULED");
    const expiresAt = new Date(now.getTime() + decisionSeconds * 1000);
    const held = await tx.workerReservation.updateMany({
      where: { id: reservationId, providerId, requestId, status: "PREPARING", expiresAt: { gt: now } },
      data: { status: "OFFERED", expiresAt },
    });
    if (held.count !== 1) throw new OfferError("RESERVATION_INVALID");
    const reservation = await tx.workerReservation.findUnique({ where: { id: reservationId }, select: { workerId: true } });
    return tx.providerOffer.create({
      data: { requestId, providerId, workerId: reservation.workerId, reservationId, expiresAt, ...data },
    });
  });
}

// PENDING → WITHDRAWN (only before its deadline) and the worker is freed.
export function withdrawOffer(providerId, requestId) {
  return prisma.$transaction(async (tx) => {
    const now = new Date();
    const offer = await tx.providerOffer.findFirst({ where: { providerId, requestId, status: "PENDING", expiresAt: { gt: now } }, select: { id: true, reservationId: true } });
    if (!offer) throw new OfferError("NO_PENDING_OFFER");
    const done = await tx.providerOffer.updateMany({ where: { id: offer.id, status: "PENDING" }, data: { status: "WITHDRAWN", closedAt: now } });
    if (done.count !== 1) throw new OfferError("NO_PENDING_OFFER");
    const reservation = await releaseInTx(tx, offer.reservationId, "OFFER_WITHDRAWN", ["OFFERED"], now);
    return { offerId: offer.id, reservation };
  });
}

export function findDueOffers(now = new Date(), take = 100) {
  return prisma.providerOffer.findMany({ where: { status: "PENDING", expiresAt: { lte: now } }, select: { id: true, requestId: true, providerId: true, reservationId: true }, take });
}

export function expireOffer(offer, now = new Date()) {
  return prisma.$transaction(async (tx) => {
    const done = await tx.providerOffer.updateMany({ where: { id: offer.id, status: "PENDING", expiresAt: { lte: now } }, data: { status: "EXPIRED", closedAt: now } });
    if (done.count !== 1) return null;
    return releaseInTx(tx, offer.reservationId, "OFFER_EXPIRED", ["OFFERED"], now);
  });
}

export function findDueReservations(now = new Date(), take = 100) {
  return prisma.workerReservation.findMany({ where: { status: "PREPARING", expiresAt: { lte: now } }, select: { id: true }, take });
}

// Request cancelled: close pending offers and release every active reservation.
// Window ended: release PREPARING reservations only (submitted offers keep their own timers).
export function closeOffersForRequest(requestId, { includeOffers }) {
  return prisma.$transaction(async (tx) => {
    const now = new Date();
    if (includeOffers) {
      await tx.providerOffer.updateMany({ where: { requestId, status: "PENDING" }, data: { status: "CLOSED", closedAt: now } });
    }
    const reservations = await tx.workerReservation.findMany({
      where: { requestId, status: { in: includeOffers ? ACTIVE_RESERVATION : ["PREPARING"] } },
      select: { id: true },
    });
    const released = [];
    for (const r of reservations) {
      const result = await releaseInTx(tx, r.id, "REQUEST_CLOSED", includeOffers ? ACTIVE_RESERVATION : ["PREPARING"], now);
      if (result) released.push(result);
    }
    return released;
  });
}

// After an offer ends: a request whose window is closed and has no pending offers has no response.
export async function settleRequestIfIdle(requestId) {
  return prisma.$transaction(async (tx) => {
    const pending = await tx.providerOffer.count({ where: { requestId, status: "PENDING" } });
    const openRound = await tx.requestBroadcast.count({ where: { requestId, endedAt: null } });
    if (pending || openRound) return false;
    const moved = await tx.serviceRequest.updateMany({ where: { id: requestId, status: "SEARCHING" }, data: { status: "NO_RESPONSE", searchEndsAt: null } });
    return moved.count === 1;
  });
}

export async function skipRequest(providerId, requestId) {
  return prisma.$transaction(async (tx) => {
    const pending = await tx.providerOffer.count({ where: { providerId, requestId, status: "PENDING" } });
    if (pending) throw new OfferError("OFFER_PENDING");
    const done = await tx.requestRecipient.updateMany({ where: { providerId, requestId, skippedAt: null }, data: { skippedAt: new Date() } });
    if (done.count !== 1) throw new OfferError("NOT_RECIPIENT");
    const active = await tx.workerReservation.findFirst({ where: { providerId, requestId, status: "PREPARING" }, select: { id: true } });
    return active ? releaseInTx(tx, active.id, "CANCELLED_BY_PROVIDER", ["PREPARING"], new Date()) : null;
  });
}

export async function countOffers(requestId) {
  const [received, pending] = await Promise.all([
    prisma.providerOffer.count({ where: { requestId } }),
    prisma.providerOffer.count({ where: { requestId, status: "PENDING" } }),
  ]);
  return { received, pending };
}

export function findRequestCustomer(requestId) {
  return prisma.serviceRequest.findUnique({ where: { id: requestId }, select: { customerId: true } });
}

export function findWorkerUserId(workerId) {
  return prisma.worker.findUnique({ where: { id: workerId }, select: { userId: true } }).then((w) => w?.userId);
}
