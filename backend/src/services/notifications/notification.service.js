// Persistent notifications (CLAUDE.md §16): save → Socket.IO `notification:created` → FCM push.
// Delivery problems are logged and never undo or fail the marketplace action that caused them.
import {
  activeTokensFor,
  countUnread,
  createNotifications,
  deactivateTokens,
  deactivateUserToken,
  findAdminIds,
  findJobContext,
  findNotificationRequests,
  findOfferContext,
  findProviderContext,
  findProviderUserIds,
  findRequestContext,
  listNotifications,
  markAllRead,
  markRead,
  upsertDeviceToken,
} from "../../repositories/notification.repository.js";
import { findReport } from "../../repositories/penalty.repository.js";
import { emitToUser } from "../../sockets/emitter.js";
import { sendPush } from "./fcm.service.js";
import { serviceTitle } from "../../utils/requestServices.js";

export const NOTIFICATION_EVENT = "notification:created";

const rupees = (n) => `Rs ${Number(n).toLocaleString("en-PK")}`;

// Adds which request a notification is about (`requestId`, `subject` e.g. "Leaking pipe") so the notification
// page can group the steps of one request. Extra information only: if it fails, the notification goes out without it.
async function withSubject(items) {
  try {
    const requests = await findNotificationRequests(items);
    return items.map((n) => {
      const r = requests.get(n.entityId);
      return { ...n, requestId: r?.id ?? null, subject: r ? serviceTitle(r) : null };
    });
  } catch (error) {
    console.error("Notification subject lookup failed:", error.message);
    return items;
  }
}

// items: [{ userId, type, title, body, link, entityType, entityId }]
async function deliver(items) {
  const list = items.filter((i) => i.userId);
  if (list.length === 0) return;
  const saved = await withSubject(await createNotifications(list));
  for (const n of saved) emitToUser(n.userId, NOTIFICATION_EVENT, { notification: { ...n, userId: undefined } });

  const tokens = await activeTokensFor([...new Set(saved.map((n) => n.userId))]);
  const dead = [];
  for (const n of saved) {
    const mine = tokens.filter((t) => t.userId === n.userId).map((t) => t.token);
    if (mine.length === 0) continue;
    try {
      const result = await sendPush(mine, { title: n.title, body: n.body, link: n.link, notificationId: n.id });
      dead.push(...result.dead);
    } catch (error) {
      console.error("Push delivery failed:", error.message);
    }
  }
  if (dead.length) await deactivateTokens(dead);
}

// Fire-and-forget entry point used by business services.
export function notify(items) {
  return deliver([].concat(items)).catch((error) => console.error("Notification failed:", error.message));
}

// ---- reading and device tokens (REST) ----
export async function listMyNotifications(userId, { limit = 20, before } = {}) {
  const [items, unread] = await Promise.all([listNotifications(userId, { take: limit, before }), countUnread(userId)]);
  return { notifications: await withSubject(items), unreadCount: unread, hasMore: items.length === limit };
}

export async function readNotification(userId, id) {
  await markRead(userId, id);
  return { unreadCount: await countUnread(userId) };
}

export async function readAllNotifications(userId) {
  await markAllRead(userId);
  return { unreadCount: 0 };
}

export async function registerDevice(userId, token, userAgent) {
  await upsertDeviceToken(userId, token, userAgent?.slice(0, 300) ?? null);
}

export async function unregisterDevice(userId, token) {
  await deactivateUserToken(userId, token);
}

// ---- message catalogue: one function per event, so wording stays consistent ----
// Each takes ids and loads what it needs, so callers stay one line. All are fire-and-forget.
const requestLink = (requestId) => `/app/requests/${requestId}`;
const providerRequestLink = (requestId) => `/provider/requests/${requestId}`;
const safely = (fn) => (...args) => fn(...args).catch((error) => console.error("Notification failed:", error.message));

export const notifyProvidersOfRequest = safely(async (providerIds, requestId) => {
  if (!providerIds.length) return;
  const [userIds, r] = await Promise.all([findProviderUserIds(providerIds), findRequestContext(requestId)]);
  if (!r) return;
  const what = serviceTitle(r);
  await notify(
    userIds.map((userId) => ({
      userId,
      type: "REQUEST_NEW",
      title: "New request near you",
      body: `${what}${r.city ? ` in ${r.city}` : ""}. Respond before the time runs out.`,
      link: providerRequestLink(requestId),
      entityType: "REQUEST",
      entityId: requestId,
    })),
  );
});

export const notifyCustomerOfOffer = safely(async (offerId) => {
  const o = await findOfferContext(offerId);
  if (!o) return;
  await notify({
    userId: o.request.customerId,
    type: "OFFER_NEW",
    title: "New offer received",
    body: `${o.provider.businessName} offered ${rupees(o.priceAmount)}${o.priceType === "ESTIMATE" ? " (estimate)" : ""}. You have 59 seconds to decide.`,
    link: requestLink(o.requestId),
    entityType: "REQUEST",
    entityId: o.requestId,
  });
});

export const notifyOfferExpired = safely(async (offerId) => {
  const o = await findOfferContext(offerId);
  if (!o) return;
  await notify([
    { userId: o.request.customerId, type: "OFFER_EXPIRED", title: "An offer expired", body: `The offer from ${o.provider.businessName} ran out of time.`, link: requestLink(o.requestId), entityType: "REQUEST", entityId: o.requestId },
    { userId: o.provider.userId, type: "OFFER_EXPIRED", title: "Your offer expired", body: "The customer did not answer in time. Your worker is free again.", link: providerRequestLink(o.requestId), entityType: "REQUEST", entityId: o.requestId },
  ]);
});

export const notifyOfferRejected = safely(async (offerId) => {
  const o = await findOfferContext(offerId);
  if (!o) return;
  await notify({ userId: o.provider.userId, type: "OFFER_REJECTED", title: "Offer declined", body: "The customer declined your offer. Your worker is free again.", link: providerRequestLink(o.requestId), entityType: "REQUEST", entityId: o.requestId });
});

export const notifyOfferAccepted = safely(async (offerId, jobId, closedProviderIds = []) => {
  const [o, closedUserIds] = await Promise.all([findOfferContext(offerId), findProviderUserIds(closedProviderIds)]);
  if (!o) return;
  const workerName = o.worker.user.fullName;
  await notify([
    { userId: o.request.customerId, type: "JOB_ASSIGNED", title: "Provider assigned", body: `${o.provider.businessName} will send ${workerName}.`, link: requestLink(o.requestId), entityType: "JOB", entityId: jobId },
    { userId: o.provider.userId, type: "OFFER_ACCEPTED", title: "Offer accepted", body: `The customer accepted your offer. ${workerName} has the job.`, link: `/provider/jobs/${jobId}`, entityType: "JOB", entityId: jobId },
    { userId: o.worker.user.id, type: "JOB_ASSIGNED", title: "New job for you", body: "Open the job and confirm it.", link: `/worker/jobs/${jobId}`, entityType: "JOB", entityId: jobId },
    ...closedUserIds.map((userId) => ({ userId, type: "OFFER_CLOSED", title: "Customer chose another offer", body: "Your worker is free again.", link: providerRequestLink(o.requestId), entityType: "REQUEST", entityId: o.requestId })),
  ]);
});

// Every job step (decision 2026-12-10: push every step). The worker is not told about their own steps.
const STEP_TEXT = {
  CONFIRMED: { customer: ["Job confirmed", (j) => `${j.workerName} confirmed your job.`], provider: ["Worker confirmed", (j) => `${j.workerName} confirmed the job.`] },
  ON_THE_WAY: { customer: ["Worker on the way", (j) => `${j.workerName} is on the way.`], provider: ["Worker on the way", (j) => `${j.workerName} is travelling to the customer.`] },
  INSPECTION: { customer: ["Worker arrived", (j) => `${j.workerName} has arrived and is checking the problem.`], provider: ["Worker arrived", (j) => `${j.workerName} is inspecting.`] },
  IN_PROGRESS: { customer: ["Work started", (j) => `Work started at ${rupees(j.agreedPrice)}.`], provider: ["Work started", (j) => `Work started at ${rupees(j.agreedPrice)}.`] },
  PRICE_APPROVAL_PENDING: {
    customer: ["New price to approve", (j) => `The worker proposed ${rupees(j.revisionAmount)}. Work starts only if you approve.`],
    provider: ["New price sent", (j) => `${j.workerName} sent ${rupees(j.revisionAmount)} to the customer.`],
  },
  COMPLETED: { customer: ["Work finished", (j) => `Please pay ${rupees(j.agreedPrice)} to the worker.`], provider: ["Work finished", (j) => `${j.workerName} finished the job.`] },
  PAID: { customer: ["Payment recorded", (j) => `${rupees(j.amountPaid)} received. Thank you!`], provider: ["Job paid", (j) => `${rupees(j.amountPaid)} collected by ${j.workerName}.`] },
  FEE_PAID: { customer: ["Inspection fee recorded", (j) => `${rupees(j.amountPaid)} inspection fee received.`], provider: ["Inspection fee collected", (j) => `${rupees(j.amountPaid)} collected by ${j.workerName}.`] },
  PRICE_APPROVED: {
    provider: ["New price approved", (j) => `The customer approved ${rupees(j.agreedPrice)}.`],
    worker: ["Price approved — start work", (j) => `The customer approved ${rupees(j.agreedPrice)}. You can start the work.`],
  },
  PRICE_REJECTED: {
    provider: ["New price declined", () => "The customer declined. The job closes as inspection only."],
    worker: ["Price declined — do not start", (j) => `Do not do the work. Collect the inspection fee of ${rupees(j.inspectionFee ?? 0)}.`],
  },
};

export const notifyJobStep = safely(async (step, jobId) => {
  const text = STEP_TEXT[step];
  const c = text && (await findJobContext(jobId));
  if (!c) return;
  const j = { ...c, workerName: c.worker.user.fullName, revisionAmount: c.priceRevisions[0]?.amount };
  const targets = {
    customer: [c.customerId, requestLink(c.requestId)],
    provider: [c.provider.userId, `/provider/jobs/${jobId}`],
    worker: [c.worker.user.id, `/worker/jobs/${jobId}`],
  };
  await notify(
    Object.entries(text).map(([who, [title, body]]) => ({ userId: targets[who][0], type: `JOB_${step}`, title, body: body(j), link: targets[who][1], entityType: "JOB", entityId: jobId })),
  );
});

export const notifyAdminsOfVerification = safely(async (providerId) => {
  const [adminIds, p] = await Promise.all([findAdminIds(), findProviderContext(providerId)]);
  await notify(
    adminIds.map((userId) => ({
      userId,
      type: "VERIFICATION_PENDING",
      title: "Provider needs review",
      body: `${p?.businessName ?? "A provider"} submitted documents that need a manual check.`,
      link: `/admin/providers/${providerId}`,
      entityType: "PROVIDER",
      entityId: providerId,
    })),
  );
});

// Result of a check that ran after the documents were read in the background.
export const notifyVerificationChecked = safely(async (providerId, approved) => {
  const p = await findProviderContext(providerId);
  if (!p) return;
  await notify({
    userId: p.userId,
    type: approved ? "VERIFICATION_APPROVED" : "VERIFICATION_REVIEW",
    title: approved ? "Your business is verified" : "Documents sent for review",
    body: approved
      ? "Your documents matched. You can now go online and receive requests."
      : "Some details could not be confirmed automatically. An admin will review your documents.",
    link: "/provider/setup",
    entityType: "PROVIDER",
    entityId: providerId,
  });
});

// ---- cancellations, penalties and reports (decision 2026-12-13) ----
const dateText = (d) => new Date(d).toLocaleDateString("en-PK", { day: "numeric", month: "short" });

// by: "PROVIDER" | "WORKER"
export const notifyJobCancelled = safely(async (jobId, by) => {
  const c = await findJobContext(jobId);
  if (!c) return;
  const toCustomer = { userId: c.customerId, type: "JOB_CANCELLED", title: "Your job was cancelled", body: `${c.provider.businessName} cancelled this job. You can send a new request.`, link: requestLink(c.requestId) };
  const toProvider = (title, body) => ({ userId: c.provider.userId, type: "JOB_CANCELLED", title, body, link: `/provider/jobs/${jobId}` });
  const toWorker = (body) => ({ userId: c.worker.user.id, type: "JOB_CANCELLED", title: "Job cancelled", body, link: `/worker/jobs/${jobId}` });
  const items = {
    WORKER: [toCustomer, toProvider("A worker cancelled a job", `${c.worker.user.fullName} cancelled a job. A penalty may apply.`)],
    PROVIDER: [toCustomer, toWorker("Your business cancelled this job. You do not need to go.")],
    // The customer cancelled before the worker set off: no penalty for the business.
    CUSTOMER: [
      toProvider("The customer cancelled a job", "The customer cancelled before the worker set off. No penalty for you."),
      toWorker("The customer cancelled this job. You do not need to go."),
    ],
  }[by];
  await notify(items.map((i) => ({ ...i, entityType: "JOB", entityId: jobId })));
});

export const notifyPenalty = safely(async (providerId, { amount, reasons, suspendedUntil }) => {
  const [userId] = await findProviderUserIds([providerId]);
  const parts = [];
  if (amount > 0) parts.push(`${rupees(amount)} added to your dues (${reasons.join(", ")}).`);
  if (suspendedUntil) parts.push(`You cannot go online until ${dateText(suspendedUntil)}.`);
  await notify({ userId, type: "PENALTY", title: suspendedUntil ? "Business suspended" : "Penalty added", body: parts.join(" "), link: "/provider/penalties", entityType: "PROVIDER", entityId: providerId });
});

export const notifyPenaltySettled = safely(async (providerId, { amount, status }) => {
  const [userId] = await findProviderUserIds([providerId]);
  const title = status === "PAID" ? "Penalty marked as paid" : "Penalty waived";
  await notify({ userId, type: "PENALTY_SETTLED", title, body: `${rupees(amount)} is no longer in your dues.`, link: "/provider/penalties", entityType: "PROVIDER", entityId: providerId });
});

export const notifyAdminsOfReport = safely(async (reportId) => {
  const [adminIds, r] = await Promise.all([findAdminIds(), findReport(reportId)]);
  if (!r) return;
  await notify(
    adminIds.map((userId) => ({
      userId,
      type: "REPORT_OPENED",
      title: "New problem report",
      body: `${r.customer.fullName} reported ${r.provider.businessName}.`,
      link: `/admin/reports/${reportId}`,
      entityType: "REPORT",
      entityId: reportId,
    })),
  );
});

export const notifyReportClosed = safely(async (reportId) => {
  const r = await findReport(reportId);
  if (!r) return;
  await notify({
    userId: r.customer.id,
    type: "REPORT_CLOSED",
    title: "Your report was reviewed",
    body: r.status === "RESOLVED" ? "Thank you. We reviewed your report and took action." : "Thank you. We reviewed your report.",
    link: requestLink(r.job.requestId),
    entityType: "REPORT",
    entityId: reportId,
  });
});
