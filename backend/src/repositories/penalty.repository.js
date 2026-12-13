// Penalties, penalty rules and customer reports (decision 2026-12-13).
import { prisma } from "../config/prisma.js";

// Used until the admin saves the rules for the first time.
export const DEFAULT_PENALTY_SETTINGS = Object.freeze({
  cancellationFee: 200,
  repeatCount: 3,
  repeatWindowDays: 30,
  repeatFee: 1000,
  suspensionDays: 3,
  duesLimit: 2000,
});

const SETTINGS_FIELDS = Object.keys(DEFAULT_PENALTY_SETTINGS);

export async function getPenaltySettings(db = prisma) {
  const row = await db.penaltySettings.findUnique({ where: { id: 1 } });
  if (!row) return { ...DEFAULT_PENALTY_SETTINGS, updatedAt: null };
  return { ...Object.fromEntries(SETTINGS_FIELDS.map((k) => [k, row[k]])), updatedAt: row.updatedAt };
}

export function savePenaltySettings(values, adminId) {
  const data = { ...values, updatedById: adminId };
  return prisma.penaltySettings.upsert({ where: { id: 1 }, create: { id: 1, ...DEFAULT_PENALTY_SETTINGS, ...data }, update: data });
}

// ---- penalties ----
const penaltySelect = {
  id: true,
  providerId: true,
  jobId: true,
  reportId: true,
  reason: true,
  amount: true,
  note: true,
  status: true,
  issuedById: true,
  resolvedAt: true,
  resolutionNote: true,
  createdAt: true,
  provider: { select: { id: true, businessName: true } },
  issuedBy: { select: { fullName: true } },
  resolvedBy: { select: { fullName: true } },
};

export function createPenalty(data, db = prisma) {
  return db.penalty.create({ data, select: penaltySelect });
}

export function listPenalties(where, take = 100) {
  return prisma.penalty.findMany({ where, orderBy: { createdAt: "desc" }, take, select: penaltySelect });
}

export function findPenalty(id) {
  return prisma.penalty.findUnique({ where: { id }, select: penaltySelect });
}

// Paid or waived — only from UNPAID, so two admins cannot settle the same penalty twice.
export async function resolvePenalty(id, status, adminId, note) {
  const done = await prisma.penalty.updateMany({
    where: { id, status: "UNPAID" },
    data: { status, resolvedAt: new Date(), resolvedById: adminId, resolutionNote: note ?? null },
  });
  return done.count === 1;
}

export async function sumUnpaid(providerId, db = prisma) {
  const r = await db.penalty.aggregate({ where: { providerId, status: "UNPAID" }, _sum: { amount: true } });
  return r._sum.amount ?? 0;
}

export function countCancelledJobs(providerId, since, db = prisma) {
  // Only cancellations by the business or its workers; customers cancelling do not count.
  return db.job.count({ where: { providerId, status: "CANCELLED", cancelledAt: { gte: since }, NOT: { cancelledBy: { is: { role: "CUSTOMER" } } } } });
}

// ---- suspension / online blocking ----
export function findProviderStanding(providerId, db = prisma) {
  return db.providerProfile.findUnique({
    where: { id: providerId },
    select: { id: true, userId: true, businessName: true, isOnline: true, suspendedUntil: true },
  });
}

export function suspendProvider(providerId, until, db = prisma) {
  return db.providerProfile.update({ where: { id: providerId }, data: { suspendedUntil: until, isOnline: false } });
}

export function setProviderOffline(providerId, db = prisma) {
  return db.providerProfile.updateMany({ where: { id: providerId, isOnline: true }, data: { isOnline: false } });
}

export function liftSuspension(providerId) {
  return prisma.providerProfile.updateMany({ where: { id: providerId }, data: { suspendedUntil: null } });
}

// ---- reports ----
const reportSelect = {
  id: true,
  jobId: true,
  reason: true,
  note: true,
  status: true,
  resolvedAt: true,
  resolutionNote: true,
  createdAt: true,
  customer: { select: { id: true, fullName: true, phone: true, email: true } },
  provider: { select: { id: true, businessName: true } },
  resolvedBy: { select: { fullName: true } },
  job: {
    select: {
      id: true,
      requestId: true,
      status: true,
      agreedPrice: true,
      createdAt: true,
      worker: { select: { user: { select: { fullName: true } } } },
      request: { select: { category: { select: { name: true } } } },
    },
  },
  penalties: { select: { id: true, amount: true, reason: true, status: true } },
};

export function createReport(data) {
  return prisma.jobReport.create({ data, select: reportSelect });
}

export function findReportForJob(jobId) {
  return prisma.jobReport.findUnique({ where: { jobId }, select: reportSelect });
}

export function findReport(id) {
  return prisma.jobReport.findUnique({ where: { id }, select: reportSelect });
}

export function listReports(where, take = 100) {
  return prisma.jobReport.findMany({ where, orderBy: { createdAt: "desc" }, take, select: reportSelect });
}

// Resolve or dismiss an OPEN report, optionally issuing a penalty in the same transaction.
export function closeReport({ reportId, status, adminId, note, penalty }) {
  return prisma.$transaction(async (tx) => {
    const done = await tx.jobReport.updateMany({
      where: { id: reportId, status: "OPEN" },
      data: { status, resolvedAt: new Date(), resolvedById: adminId, resolutionNote: note ?? null },
    });
    if (done.count !== 1) return null;
    return penalty ? createPenalty(penalty, tx) : true;
  });
}
