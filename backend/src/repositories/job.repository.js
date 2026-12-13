import { prisma } from "../config/prisma.js";
import { servicesSelect } from "../utils/requestServices.js";

export const ACTIVE_JOB_STATUSES = ["ASSIGNED", "ON_THE_WAY", "INSPECTION", "PRICE_APPROVAL_PENDING", "IN_PROGRESS", "COMPLETED"];

export class JobError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

const jobSelect = {
  id: true,
  requestId: true,
  customerId: true,
  providerId: true,
  workerId: true,
  status: true,
  priceType: true,
  estimatedPrice: true,
  agreedPrice: true,
  inspectionFee: true,
  inspectionFindings: true,
  inspectionNote: true,
  confirmedAt: true,
  completedAt: true,
  paidAt: true,
  amountPaid: true,
  workerLatitude: true,
  workerLongitude: true,
  workerLocationAt: true,
  cancelledAt: true,
  cancelReason: true,
  cancelNote: true,
  cancelledBy: { select: { fullName: true, role: true } },
  reports: { select: { id: true, reason: true, status: true, createdAt: true } },
  createdAt: true,
  updatedAt: true,
  offer: { select: { arrivalMinutes: true, atPreferredTime: true, note: true, closedAt: true } },
  provider: { select: { businessName: true, businessPhone: true, descriptionLanguage: true, user: { select: { phone: true } } } },
  worker: { select: { userId: true, user: { select: { fullName: true, phone: true } } } },
  customer: { select: { fullName: true, phone: true, email: true } },
  request: {
    select: {
      id: true,
      description: true,
      descriptionUrdu: true,
      descriptionRoman: true,
      addressLine: true,
      city: true,
      latitude: true,
      longitude: true,
      preferredTime: true,
      preferredAt: true,
      category: { select: { id: true, name: true, icon: true } },
      service: { select: { id: true, name: true } },
      categories: servicesSelect,
      images: { orderBy: { sortOrder: "asc" }, select: { id: true, width: true, height: true } },
    },
  },
  history: { orderBy: { createdAt: "asc" }, select: { id: true, fromStatus: true, toStatus: true, note: true, createdAt: true, changedBy: { select: { fullName: true, role: true } } } },
  priceRevisions: { orderBy: { createdAt: "asc" }, select: { id: true, amount: true, reason: true, status: true, respondedAt: true, createdAt: true } },
  photos: { orderBy: { createdAt: "asc" }, select: { id: true, width: true, height: true, createdAt: true } },
};

export function findJobById(id) {
  return prisma.job.findUnique({ where: { id }, select: jobSelect });
}

export function findJobForRequest(requestId) {
  return prisma.job.findUnique({ where: { requestId }, select: jobSelect });
}

export function findWorkerByUserId(userId) {
  return prisma.worker.findUnique({ where: { userId }, select: { id: true, providerId: true } });
}

export function listJobs(where, take = 50) {
  return prisma.job.findMany({ where, orderBy: { createdAt: "desc" }, take, select: jobSelect });
}

// One status step for the assigned worker: conditional on the current status, recorded in history,
// worker availability kept in step. Throws STEP_NOT_ALLOWED if the job is not in `from`.
export function transition({ jobId, workerId, actorUserId, from, to, data = {}, note = null, workerStatus = null }) {
  return prisma.$transaction(async (tx) => {
    const moved = await tx.job.updateMany({ where: { id: jobId, workerId, status: from }, data: { status: to, ...data } });
    if (moved.count !== 1) throw new JobError("STEP_NOT_ALLOWED");
    await tx.jobStatusHistory.create({ data: { jobId, fromStatus: from, toStatus: to, changedById: actorUserId, note } });
    if (workerStatus) await tx.worker.updateMany({ where: { id: workerId }, data: { status: workerStatus } });
  });
}

// Before work starts the business or its worker may cancel (decision 2026-12-13).
export const CANCELLABLE_JOB_STATUSES = ["ASSIGNED", "ON_THE_WAY", "INSPECTION", "PRICE_APPROVAL_PENDING"];

// One transaction: job CANCELLED (+ history), pending price closed, worker freed, request closed.
// `inTx(tx, job)` runs inside the same transaction (penalties), so the cancellation and its
// penalties are saved together or not at all.
export function cancelJob({ jobId, actorUserId, reason, note, historyNote, inTx, statuses = CANCELLABLE_JOB_STATUSES }) {
  return prisma.$transaction(async (tx) => {
    const job = await tx.job.findUnique({ where: { id: jobId }, select: { id: true, status: true, workerId: true, requestId: true, providerId: true } });
    if (!job || !statuses.includes(job.status)) throw new JobError("NOT_CANCELLABLE");
    const now = new Date();
    const moved = await tx.job.updateMany({
      where: { id: jobId, status: job.status },
      data: { status: "CANCELLED", cancelledAt: now, cancelledById: actorUserId, cancelReason: reason, cancelNote: note ?? null, workerLatitude: null, workerLongitude: null, workerLocationAt: null },
    });
    if (moved.count !== 1) throw new JobError("NOT_CANCELLABLE");
    await tx.jobStatusHistory.create({ data: { jobId, fromStatus: job.status, toStatus: "CANCELLED", changedById: actorUserId, note: historyNote } });
    await tx.priceRevision.updateMany({ where: { jobId, status: "PENDING" }, data: { status: "REJECTED", respondedAt: now } });
    await tx.worker.updateMany({ where: { id: job.workerId, status: { in: ["ASSIGNED", "BUSY"] } }, data: { status: "AVAILABLE" } });
    await tx.serviceRequest.updateMany({ where: { id: job.requestId, status: "ACCEPTED" }, data: { status: "CANCELLED" } });
    const extra = inTx ? await inTx(tx, { ...job, cancelledAt: now }) : null;
    return { job: { ...job, fromStatus: job.status, cancelledAt: now }, extra };
  });
}

// Live tracking: only the assigned worker, and only while the job is ON_THE_WAY. Returns false otherwise.
export async function saveWorkerLocation({ jobId, workerId, latitude, longitude, at }) {
  const saved = await prisma.job.updateMany({
    where: { id: jobId, workerId, status: "ON_THE_WAY" },
    data: { workerLatitude: latitude, workerLongitude: longitude, workerLocationAt: at },
  });
  return saved.count === 1;
}

// Confirmation does not change the status; it is stamped and recorded.
export function confirmAssignment({ jobId, workerId, actorUserId }) {
  return prisma.$transaction(async (tx) => {
    const done = await tx.job.updateMany({ where: { id: jobId, workerId, status: "ASSIGNED", confirmedAt: null }, data: { confirmedAt: new Date() } });
    if (done.count !== 1) throw new JobError("STEP_NOT_ALLOWED");
    await tx.jobStatusHistory.create({ data: { jobId, fromStatus: "ASSIGNED", toStatus: "ASSIGNED", changedById: actorUserId, note: "Worker confirmed the job" } });
  });
}

// INSPECTION → PRICE_APPROVAL_PENDING with a PENDING revision (ESTIMATE jobs only).
export function proposePrice({ jobId, workerId, actorUserId, amount, reason, findings, note }) {
  return prisma.$transaction(async (tx) => {
    const moved = await tx.job.updateMany({
      where: { id: jobId, workerId, status: "INSPECTION", priceType: "ESTIMATE" },
      data: { status: "PRICE_APPROVAL_PENDING", inspectionFindings: findings, inspectionNote: note },
    });
    if (moved.count !== 1) throw new JobError("STEP_NOT_ALLOWED");
    const revision = await tx.priceRevision.create({ data: { jobId, proposedById: actorUserId, amount, reason } });
    await tx.jobStatusHistory.create({
      data: { jobId, fromStatus: "INSPECTION", toStatus: "PRICE_APPROVAL_PENDING", changedById: actorUserId, note: `New price proposed: Rs ${amount}` },
    });
    return revision;
  });
}

// Customer decision on the pending revision. Approve → IN_PROGRESS at the new price;
// reject → INSPECTION_ONLY (only the inspection fee is due).
export function decidePrice({ jobId, customerId, approve }) {
  return prisma.$transaction(async (tx) => {
    const now = new Date();
    const revision = await tx.priceRevision.findFirst({ where: { jobId, status: "PENDING", job: { customerId } }, select: { id: true, amount: true } });
    if (!revision) throw new JobError("NO_PENDING_PRICE");
    const decided = await tx.priceRevision.updateMany({ where: { id: revision.id, status: "PENDING" }, data: { status: approve ? "APPROVED" : "REJECTED", respondedAt: now } });
    if (decided.count !== 1) throw new JobError("NO_PENDING_PRICE");
    const to = approve ? "IN_PROGRESS" : "INSPECTION_ONLY";
    const moved = await tx.job.updateMany({
      where: { id: jobId, customerId, status: "PRICE_APPROVAL_PENDING" },
      data: { status: to, ...(approve ? { agreedPrice: revision.amount } : {}) },
    });
    if (moved.count !== 1) throw new JobError("STEP_NOT_ALLOWED");
    await tx.jobStatusHistory.create({
      data: {
        jobId,
        fromStatus: "PRICE_APPROVAL_PENDING",
        toStatus: to,
        changedById: customerId,
        note: approve ? `Customer approved Rs ${revision.amount}` : "Customer declined the new price",
      },
    });
    return { amount: revision.amount };
  });
}

// Cash collected: COMPLETED → PAID (agreed price) or INSPECTION_ONLY closed (inspection fee).
export function recordPayment({ jobId, workerId, actorUserId, amount }) {
  return prisma.$transaction(async (tx) => {
    const job = await tx.job.findFirst({ where: { id: jobId, workerId }, select: { status: true, agreedPrice: true, inspectionFee: true, requestId: true, paidAt: true } });
    if (!job || job.paidAt) throw new JobError("STEP_NOT_ALLOWED");
    const now = new Date();
    let moved;
    if (job.status === "COMPLETED") {
      if (amount !== job.agreedPrice) throw new JobError("WRONG_AMOUNT");
      moved = await tx.job.updateMany({ where: { id: jobId, status: "COMPLETED", paidAt: null }, data: { status: "PAID", paidAt: now, amountPaid: amount } });
      if (moved.count === 1) await tx.jobStatusHistory.create({ data: { jobId, fromStatus: "COMPLETED", toStatus: "PAID", changedById: actorUserId, note: `Cash received: Rs ${amount}` } });
    } else if (job.status === "INSPECTION_ONLY") {
      if (amount !== (job.inspectionFee ?? 0)) throw new JobError("WRONG_AMOUNT");
      moved = await tx.job.updateMany({ where: { id: jobId, status: "INSPECTION_ONLY", paidAt: null }, data: { paidAt: now, amountPaid: amount } });
      if (moved.count === 1) await tx.jobStatusHistory.create({ data: { jobId, fromStatus: "INSPECTION_ONLY", toStatus: "INSPECTION_ONLY", changedById: actorUserId, note: `Inspection fee received: Rs ${amount}` } });
    } else {
      throw new JobError("STEP_NOT_ALLOWED");
    }
    if (moved.count !== 1) throw new JobError("STEP_NOT_ALLOWED");
    await tx.worker.updateMany({ where: { id: workerId, status: { in: ["ASSIGNED", "BUSY"] } }, data: { status: "AVAILABLE" } });
    await tx.serviceRequest.updateMany({ where: { id: job.requestId, status: "ACCEPTED" }, data: { status: "COMPLETED" } });
  });
}

// ---- completion photos ----
export function countJobPhotos(jobId) {
  return prisma.jobPhoto.count({ where: { jobId } });
}

export function createJobPhoto(jobId, uploadedById, stored) {
  return prisma.jobPhoto.create({
    data: { jobId, uploadedById, publicId: stored.publicId, version: stored.version, format: stored.format, deliveryType: stored.deliveryType, bytes: stored.bytes, width: stored.width, height: stored.height },
  });
}

export function findJobPhoto(id) {
  return prisma.jobPhoto.findUnique({ where: { id }, include: { job: { select: { id: true, status: true, customerId: true, workerId: true, provider: { select: { userId: true } }, worker: { select: { userId: true } } } } } });
}

export function deleteJobPhotoRow(id) {
  return prisma.jobPhoto.delete({ where: { id } });
}

// Assigned worker may see the request's problem photos.
export function isAssignedWorkerForRequest(workerUserId, requestId) {
  return prisma.job.count({ where: { requestId, worker: { userId: workerUserId } } }).then((n) => n > 0);
}
