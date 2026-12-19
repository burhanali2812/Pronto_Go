import { prisma } from "../config/prisma.js";
import { servicesSelect } from "../utils/requestServices.js";

const select = { id: true, type: true, title: true, body: true, link: true, entityType: true, entityId: true, readAt: true, createdAt: true };

// Persist first (CLAUDE.md §16.3); delivery happens afterwards. Returns rows in input order.
export function createNotifications(rows) {
  return prisma.$transaction(rows.map((data) => prisma.notification.create({ data, select: { ...select, userId: true } })));
}

export function listNotifications(userId, { take, before }) {
  return prisma.notification.findMany({
    where: { userId, ...(before ? { createdAt: { lt: before } } : {}) },
    orderBy: { createdAt: "desc" },
    take,
    select,
  });
}

// What request and job notifications are about: Map of entityId -> { requestId, services }.
export async function findNotificationRequests(items) {
  const idsOf = (type) => [...new Set(items.filter((n) => n.entityType === type && n.entityId).map((n) => n.entityId))];
  const [requestIds, jobIds] = [idsOf("REQUEST"), idsOf("JOB")];
  const services = { id: true, category: { select: { name: true } }, service: { select: { name: true } }, categories: servicesSelect };
  const [requests, jobs] = await Promise.all([
    requestIds.length ? prisma.serviceRequest.findMany({ where: { id: { in: requestIds } }, select: services }) : [],
    jobIds.length ? prisma.job.findMany({ where: { id: { in: jobIds } }, select: { id: true, request: { select: services } } }) : [],
  ]);
  return new Map([...requests.map((r) => [r.id, r]), ...jobs.map((j) => [j.id, j.request])]);
}

export function countUnread(userId) {
  return prisma.notification.count({ where: { userId, readAt: null } });
}

export function markRead(userId, id) {
  return prisma.notification.updateMany({ where: { id, userId, readAt: null }, data: { readAt: new Date() } });
}

export function markAllRead(userId) {
  return prisma.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } });
}

// ---- device tokens ----
// A token belongs to whoever registered it last (shared browser, new login).
export function upsertDeviceToken(userId, token, userAgent) {
  return prisma.deviceToken.upsert({
    where: { token },
    create: { userId, token, userAgent, isActive: true, lastSeenAt: new Date() },
    update: { userId, userAgent, isActive: true, lastSeenAt: new Date() },
    select: { id: true },
  });
}

export function deactivateUserToken(userId, token) {
  return prisma.deviceToken.updateMany({ where: { userId, token }, data: { isActive: false } });
}

export function deactivateTokens(tokens) {
  return prisma.deviceToken.updateMany({ where: { token: { in: tokens } }, data: { isActive: false } });
}

export function activeTokensFor(userIds) {
  return prisma.deviceToken.findMany({ where: { userId: { in: userIds }, isActive: true }, select: { userId: true, token: true } });
}

export function findAdminIds() {
  return prisma.user.findMany({ where: { role: "ADMIN", status: "ACTIVE" }, select: { id: true } }).then((r) => r.map((u) => u.id));
}

export function findProviderUserIds(providerIds) {
  return prisma.providerProfile.findMany({ where: { id: { in: providerIds } }, select: { userId: true } }).then((r) => r.map((p) => p.userId));
}

// ---- context for message wording ----
export function findRequestContext(requestId) {
  return prisma.serviceRequest.findUnique({
    where: { id: requestId },
    select: { id: true, customerId: true, city: true, category: { select: { name: true } }, service: { select: { name: true } }, categories: servicesSelect },
  });
}

export function findOfferContext(offerId) {
  return prisma.providerOffer.findUnique({
    where: { id: offerId },
    select: {
      id: true,
      requestId: true,
      priceAmount: true,
      priceType: true,
      request: { select: { customerId: true } },
      provider: { select: { id: true, userId: true, businessName: true } },
      worker: { select: { user: { select: { id: true, fullName: true } } } },
    },
  });
}

export function findJobContext(jobId) {
  return prisma.job.findUnique({
    where: { id: jobId },
    select: {
      id: true,
      requestId: true,
      customerId: true,
      agreedPrice: true,
      amountPaid: true,
      inspectionFee: true,
      provider: { select: { userId: true, businessName: true } },
      worker: { select: { user: { select: { id: true, fullName: true } } } },
      priceRevisions: { orderBy: { createdAt: "desc" }, take: 1, select: { amount: true } },
    },
  });
}

export function findProviderContext(providerId) {
  return prisma.providerProfile.findUnique({ where: { id: providerId }, select: { id: true, userId: true, businessName: true } });
}
