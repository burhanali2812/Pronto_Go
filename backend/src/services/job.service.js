// Job workflow (CLAUDE.md §13–14; decisions 2026-12-10: Phases 9 and 10 built together).
// Only the assigned worker moves the job; the customer approves or rejects revised prices;
// providers and admins can view. Every step is recorded in job_status_history.
import {
  ACTIVE_JOB_STATUSES,
  CANCELLABLE_JOB_STATUSES,
  JobError,
  cancelJob,
  confirmAssignment,
  countJobPhotos,
  createJobPhoto,
  decidePrice,
  deleteJobPhotoRow,
  findJobById,
  findJobForRequest,
  findJobPhoto,
  findWorkerByUserId,
  listJobs,
  proposePrice,
  recordPayment,
  saveWorkerLocation,
  transition,
} from "../repositories/job.repository.js";
import { findProviderByUserId } from "../repositories/provider.repository.js";
import { deleteStoredImage, fetchPrivateImage, storePrivateImage } from "./storage/storage.service.js";
import { descriptionFor } from "./language/description.service.js";
import { emitToProviders, emitToUser } from "../sockets/emitter.js";
import { notifyJobCancelled, notifyJobStep } from "./notifications/notification.service.js";
import { announcePenalties, applyCancellationPenalties } from "./penalty.service.js";
import { REPORT_WINDOW_DAYS, toCustomerReport } from "./report.service.js";
import { sanitizeImage } from "../utils/image.js";
import { httpError } from "../utils/httpError.js";
import { serviceList } from "../utils/requestServices.js";

export const JOB_EVENTS = {
  assigned: "job:assigned",
  statusUpdated: "job:status_updated",
  priceRevised: "price:revised",
  priceApproved: "price:approved",
  priceRejected: "price:rejected",
  workerLocation: "job:worker_location",
};

// Location is cleared on arrival, so it is only ever kept while the worker is travelling.
const CLEAR_LOCATION = { workerLatitude: null, workerLongitude: null, workerLocationAt: null };

export const MAX_COMPLETION_PHOTOS = 3;
export const FINDINGS = ["AS_DESCRIBED", "BIGGER_PROBLEM", "NEEDS_PARTS", "DIFFERENT_PROBLEM"];

const MESSAGES = {
  STEP_NOT_ALLOWED: [409, "This step is not available right now. Refresh to see the latest job status."],
  NO_PENDING_PRICE: [409, "There is no new price waiting for your answer"],
  WRONG_AMOUNT: [400, "The amount does not match what the customer owes"],
  NOT_CANCELLABLE: [409, "This job can no longer be cancelled: work has started or the job is finished."],
};

export const CANCEL_REASON_LABELS = {
  WORKER_UNAVAILABLE: "Worker is not available",
  CANNOT_REACH_CUSTOMER: "Could not reach the customer",
  NOT_OUR_SERVICE: "This work is outside our services",
  OTHER: "Other reason",
};

function translate(error) {
  if (error instanceof JobError && MESSAGES[error.code]) return httpError(...MESSAGES[error.code]);
  if (error?.code === "P2002") return httpError(...MESSAGES.STEP_NOT_ALLOWED); // one pending revision per job
  return error;
}

const photoUrl = (id) => `/api/jobs/photos/${id}/file`;
const requestImageUrl = (id) => `/api/requests/images/${id}/file`;

// What is owed right now, so every screen shows the same clear numbers.
function amountDue(job) {
  if (job.paidAt) return 0;
  if (job.status === "INSPECTION_ONLY") return job.inspectionFee ?? 0;
  if (job.status === "COMPLETED") return job.agreedPrice;
  return null;
}

function nextStep(job) {
  switch (job.status) {
    case "ASSIGNED":
      return job.confirmedAt ? "START_TRAVEL" : "CONFIRM";
    case "ON_THE_WAY":
      return "ARRIVED";
    case "INSPECTION":
      return "REPORT_INSPECTION";
    case "PRICE_APPROVAL_PENDING":
      return "WAIT_FOR_CUSTOMER";
    case "IN_PROGRESS":
      return "COMPLETE";
    case "COMPLETED":
      return "COLLECT_PAYMENT";
    case "INSPECTION_ONLY":
      return job.paidAt ? null : "COLLECT_INSPECTION_FEE";
    default:
      return null;
  }
}

// Shared shape; contact fields are added per audience.
function baseJob(job) {
  const pending = job.priceRevisions.find((r) => r.status === "PENDING") ?? null;
  return {
    id: job.id,
    requestId: job.requestId,
    status: job.status,
    priceType: job.priceType,
    estimatedPrice: job.estimatedPrice,
    agreedPrice: job.agreedPrice,
    inspectionFee: job.inspectionFee,
    amountDue: amountDue(job),
    amountPaid: job.amountPaid,
    paidAt: job.paidAt,
    confirmedAt: job.confirmedAt,
    completedAt: job.completedAt,
    inspection: { findings: job.inspectionFindings, note: job.inspectionNote },
    arrivalMinutes: job.offer.arrivalMinutes,
    atPreferredTime: job.offer.atPreferredTime,
    acceptedAt: job.offer.closedAt ?? job.createdAt,
    category: job.request.category,
    service: job.request.service,
    services: serviceList(job.request),
    preferredTime: job.request.preferredTime,
    preferredAt: job.request.preferredAt,
    pendingRevision: pending,
    priceRevisions: job.priceRevisions,
    photos: job.photos.map((p) => ({ id: p.id, url: photoUrl(p.id), width: p.width, height: p.height })),
    history: job.history.map((h) => ({ id: h.id, fromStatus: h.fromStatus, toStatus: h.toStatus, note: h.note, createdAt: h.createdAt, by: h.changedBy ? { fullName: h.changedBy.fullName, role: h.changedBy.role } : null })),
    worker: { fullName: job.worker.user.fullName },
    canCancel: CANCELLABLE_JOB_STATUSES.includes(job.status),
    cancellation: job.cancelledAt
      ? { at: job.cancelledAt, reason: job.cancelReason, reasonLabel: CANCEL_REASON_LABELS[job.cancelReason], note: job.cancelNote, byRole: job.cancelledBy?.role ?? null }
      : null,
    // Shared only while the worker is on the way (privacy).
    workerLocation:
      job.status === "ON_THE_WAY" && job.workerLocationAt
        ? { latitude: job.workerLatitude, longitude: job.workerLongitude, updatedAt: job.workerLocationAt }
        : null,
    createdAt: job.createdAt,
  };
}

const REPORT_WINDOW_MS = REPORT_WINDOW_DAYS * 24 * 60 * 60 * 1000;

export function toCustomerJobView(job) {
  const report = toCustomerReport(job.reports?.[0]) ?? null;
  return {
    ...baseJob(job),
    canCancel: CUSTOMER_CANCELLABLE_JOB_STATUSES.includes(job.status), // until the worker sets off
    report,
    canReport: !report && Date.now() - new Date(job.updatedAt).getTime() <= REPORT_WINDOW_MS,
    provider: { businessName: job.provider.businessName, phone: job.provider.businessPhone || job.provider.user.phone } };
}

function requestDetails(job) {
  const r = job.request;
  return {
    descriptions: { original: r.description, urdu: r.descriptionUrdu, roman: r.descriptionRoman },
    description: descriptionFor(r, job.provider.descriptionLanguage),
    language: job.provider.descriptionLanguage,
    images: r.images.map((i) => ({ id: i.id, url: requestImageUrl(i.id), width: i.width, height: i.height })),
  };
}

function customerContact(job) {
  return {
    customer: { fullName: job.customer.fullName, phone: job.customer.phone, email: job.customer.phone ? null : job.customer.email },
    location: { addressLine: job.request.addressLine, city: job.request.city, latitude: job.request.latitude, longitude: job.request.longitude },
  };
}

export function toProviderJobView(job) {
  return { ...baseJob(job), ...customerContact(job), ...requestDetails(job) };
}

export function toWorkerJobView(job) {
  return { ...baseJob(job), ...customerContact(job), ...requestDetails(job), nextStep: nextStep(job), maxPhotos: MAX_COMPLETION_PHOTOS };
}

// ---- notifications (never block or fail a step) ----
async function announce(jobId, event = JOB_EVENTS.statusUpdated, extra = {}) {
  try {
    const job = await findJobById(jobId);
    if (!job) return;
    const payload = { jobId: job.id, requestId: job.requestId, status: job.status, ...extra };
    emitToUser(job.customerId, event, payload);
    emitToProviders([job.providerId], event, payload);
    emitToUser(job.worker.userId, event, payload);
    if (event !== JOB_EVENTS.statusUpdated) {
      emitToUser(job.customerId, JOB_EVENTS.statusUpdated, payload);
      emitToProviders([job.providerId], JOB_EVENTS.statusUpdated, payload);
      emitToUser(job.worker.userId, JOB_EVENTS.statusUpdated, payload);
    }
  } catch (error) {
    console.error("Job notification failed:", error.message);
  }
}

// Active = still needs someone to act (inspection-only stays active until the fee is collected).
function scopeWhere(owner, scope) {
  if (scope === "active") return { ...owner, OR: [{ status: { in: ACTIVE_JOB_STATUSES } }, { status: "INSPECTION_ONLY", paidAt: null }] };
  return { ...owner, OR: [{ status: { in: ["PAID", "CANCELLED", "DISPUTED"] } }, { status: "INSPECTION_ONLY", paidAt: { not: null } }] };
}

// ---- worker ----
async function requireWorker(userId) {
  const worker = await findWorkerByUserId(userId);
  if (!worker) throw httpError(404, "Worker profile not found");
  return worker;
}

async function requireWorkerJob(userId, jobId) {
  const worker = await requireWorker(userId);
  const job = await findJobById(jobId);
  if (!job || job.workerId !== worker.id) throw httpError(404, "Job not found"); // workers only see their own jobs
  return { worker, job };
}

export async function listWorkerJobs(userId, scope = "active") {
  const worker = await requireWorker(userId);
  return (await listJobs(scopeWhere({ workerId: worker.id }, scope))).map(toWorkerJobView);
}

export async function getWorkerJob(userId, jobId) {
  return toWorkerJobView((await requireWorkerJob(userId, jobId)).job);
}

async function step(userId, jobId, run) {
  const { worker } = await requireWorkerJob(userId, jobId);
  try {
    await run(worker);
  } catch (error) {
    throw translate(error);
  }
  announce(jobId);
  return notifiedView(userId, jobId);
}

// Which saved/push notification a worker step produces, from the job's new state.
function stepNotice(job) {
  if (job.status === "ASSIGNED") return "CONFIRMED";
  if (job.status === "INSPECTION_ONLY") return job.paidAt ? "FEE_PAID" : null;
  return job.status; // ON_THE_WAY, INSPECTION, PRICE_APPROVAL_PENDING, IN_PROGRESS, COMPLETED, PAID
}

async function notifiedView(userId, jobId) {
  const view = await getWorkerJob(userId, jobId);
  const notice = stepNotice(view);
  if (notice) notifyJobStep(notice, jobId);
  return view;
}

export const confirmJob = (userId, jobId) => step(userId, jobId, (w) => confirmAssignment({ jobId, workerId: w.id, actorUserId: userId }));

export const startTravel = (userId, jobId) =>
  step(userId, jobId, async (w) => {
    const job = await findJobById(jobId);
    if (!job.confirmedAt) throw new JobError("STEP_NOT_ALLOWED");
    await transition({ jobId, workerId: w.id, actorUserId: userId, from: "ASSIGNED", to: "ON_THE_WAY", workerStatus: "BUSY", note: "Worker is on the way" });
  });

export const markArrived = (userId, jobId) =>
  step(userId, jobId, (w) =>
    transition({ jobId, workerId: w.id, actorUserId: userId, from: "ON_THE_WAY", to: "INSPECTION", data: CLEAR_LOCATION, note: "Worker arrived and is inspecting" }),
  );

// The worker's phone sends its position every few seconds while travelling; the customer and the
// provider see it live on a map. Not a job step: no history entry and no saved notification.
export async function shareWorkerLocation(userId, jobId, { latitude, longitude }) {
  const { worker, job } = await requireWorkerJob(userId, jobId);
  const at = new Date();
  if (!(await saveWorkerLocation({ jobId, workerId: worker.id, latitude, longitude, at }))) {
    throw httpError(409, "Your location is shared only while you are on the way");
  }
  const payload = { jobId, requestId: job.requestId, latitude, longitude, updatedAt: at };
  emitToUser(job.customerId, JOB_EVENTS.workerLocation, payload);
  emitToProviders([job.providerId], JOB_EVENTS.workerLocation, payload);
  return { updatedAt: at };
}

// After inspection: continue at the agreed price, or (ESTIMATE only) propose a new price.
export async function reportInspection(userId, jobId, input) {
  const { worker, job } = await requireWorkerJob(userId, jobId);
  try {
    if (input.action === "REVISE") {
      if (job.priceType !== "ESTIMATE") throw httpError(400, "This job has a fixed price. Continue at the agreed price.");
      await proposePrice({ jobId, workerId: worker.id, actorUserId: userId, amount: input.amount, reason: input.reason || null, findings: input.findings, note: input.note || null });
    } else {
      await transition({
        jobId,
        workerId: worker.id,
        actorUserId: userId,
        from: "INSPECTION",
        to: "IN_PROGRESS",
        data: { inspectionFindings: input.findings, inspectionNote: input.note || null },
        note: `Work started at the agreed price (Rs ${job.agreedPrice})`,
      });
    }
  } catch (error) {
    throw translate(error);
  }
  announce(jobId, input.action === "REVISE" ? JOB_EVENTS.priceRevised : JOB_EVENTS.statusUpdated);
  return notifiedView(userId, jobId);
}

export async function addCompletionPhoto(userId, jobId, buffer) {
  const { job } = await requireWorkerJob(userId, jobId);
  if (job.status !== "IN_PROGRESS") throw httpError(409, "Add photos when the work is done, before marking it finished");
  if ((await countJobPhotos(jobId)) >= MAX_COMPLETION_PHOTOS) throw httpError(400, `You can add up to ${MAX_COMPLETION_PHOTOS} photos`);
  const image = await sanitizeImage(buffer);
  const stored = await storePrivateImage(image, { subfolder: `jobs/${jobId}`, tags: ["job-completion"] });
  try {
    await createJobPhoto(jobId, userId, stored);
  } catch (error) {
    await deleteStoredImage(stored);
    throw error;
  }
  return getWorkerJob(userId, jobId);
}

export async function removeCompletionPhoto(userId, jobId, photoId) {
  const { job } = await requireWorkerJob(userId, jobId);
  const photo = await findJobPhoto(photoId);
  if (!photo || photo.jobId !== job.id) throw httpError(404, "Photo not found");
  if (job.status !== "IN_PROGRESS") throw httpError(409, "Photos of a finished job cannot be removed");
  await deleteJobPhotoRow(photo.id);
  await deleteStoredImage(photo);
  return getWorkerJob(userId, jobId);
}

export const completeJob = (userId, jobId) =>
  step(userId, jobId, async (w) => {
    if ((await countJobPhotos(jobId)) < 1) throw httpError(400, "Add at least one photo of the finished work");
    await transition({ jobId, workerId: w.id, actorUserId: userId, from: "IN_PROGRESS", to: "COMPLETED", data: { completedAt: new Date() }, note: "Work finished" });
  });

export const collectPayment = (userId, jobId, amount) => step(userId, jobId, (w) => recordPayment({ jobId, workerId: w.id, actorUserId: userId, amount }));

// ---- customer ----
export async function customerJobForRequest(requestId) {
  const job = await findJobForRequest(requestId);
  return job ? toCustomerJobView(job) : null;
}

export async function decideRevisedPrice(customerId, requestId, approve) {
  const job = await findJobForRequest(requestId);
  if (!job || job.customerId !== customerId) throw httpError(404, "Job not found");
  try {
    await decidePrice({ jobId: job.id, customerId, approve });
  } catch (error) {
    throw translate(error);
  }
  announce(job.id, approve ? JOB_EVENTS.priceApproved : JOB_EVENTS.priceRejected);
  notifyJobStep(approve ? "PRICE_APPROVED" : "PRICE_REJECTED", job.id);
}

// ---- cancellation by the customer (decision 2026-12-13: until the worker sets off; no fee) ----
export const CUSTOMER_CANCELLABLE_JOB_STATUSES = ["ASSIGNED"];

export async function cancelJobByCustomer(customerId, requestId, note) {
  const job = await findJobForRequest(requestId);
  if (!job || job.customerId !== customerId) throw httpError(404, "Job not found");
  const tooLate = httpError(409, "The worker is already on the way, so this job can't be cancelled in the app. Please call the business.");
  if (!CUSTOMER_CANCELLABLE_JOB_STATUSES.includes(job.status)) throw tooLate;
  try {
    await cancelJob({ jobId: job.id, actorUserId: customerId, reason: null, note, historyNote: "Job cancelled by the customer", statuses: CUSTOMER_CANCELLABLE_JOB_STATUSES });
  } catch (error) {
    if (error instanceof JobError) throw tooLate;
    throw error;
  }
  announce(job.id);
  notifyJobCancelled(job.id, "CUSTOMER");
}

// ---- cancellation by the business or its worker (before work starts) ----
async function cancel(job, { actorUserId, by, reason, note }) {
  let result;
  try {
    result = await cancelJob({
      jobId: job.id,
      actorUserId,
      reason,
      note,
      historyNote: by === "WORKER" ? "Job cancelled by the worker" : "Job cancelled by the business",
      inTx: (tx, j) => applyCancellationPenalties(tx, { providerId: j.providerId, jobId: j.id, cancelledAt: j.cancelledAt }),
    });
  } catch (error) {
    throw translate(error);
  }
  announce(job.id);
  notifyJobCancelled(job.id, by);
  announcePenalties(job.providerId, result.extra);
}

export async function cancelJobByWorker(userId, jobId, input) {
  const { job } = await requireWorkerJob(userId, jobId);
  await cancel(job, { actorUserId: userId, by: "WORKER", ...input });
  return getWorkerJob(userId, jobId);
}

export async function cancelJobByProvider(userId, jobId, input) {
  const provider = await findProviderByUserId(userId);
  const job = await findJobById(jobId);
  if (!provider || !job || job.providerId !== provider.id) throw httpError(404, "Job not found");
  await cancel(job, { actorUserId: userId, by: "PROVIDER", ...input });
  return getProviderJob(userId, jobId);
}

// ---- provider (view only) ----
export async function listProviderJobs(userId, scope = "active") {
  const provider = await findProviderByUserId(userId);
  if (!provider) throw httpError(404, "Business profile not found");
  return (await listJobs(scopeWhere({ providerId: provider.id }, scope))).map(toProviderJobView);
}

export async function getProviderJob(userId, jobId) {
  const provider = await findProviderByUserId(userId);
  const job = await findJobById(jobId);
  if (!provider || !job || job.providerId !== provider.id) throw httpError(404, "Job not found");
  return toProviderJobView(job);
}

// ---- completion photo file: customer, provider, assigned worker or admin ----
export async function getJobPhotoFile(photoId, user) {
  const photo = await findJobPhoto(photoId);
  const j = photo?.job;
  const allowed =
    j && (user.role === "ADMIN" || j.customerId === user.id || j.provider.userId === user.id || j.worker.userId === user.id);
  if (!allowed) throw httpError(404, "Photo not found");
  return fetchPrivateImage(photo);
}
