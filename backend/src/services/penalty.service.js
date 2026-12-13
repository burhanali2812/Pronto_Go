// Penalties for businesses (decision 2026-12-13). Rules are set by the admin. Cancellations add
// penalties automatically; the admin can add, settle (paid) or waive penalties. Unpaid penalties
// are the business's dues: above the admin's limit, or while suspended, it cannot go online.
import {
  countCancelledJobs,
  createPenalty,
  findPenalty,
  findProviderStanding,
  getPenaltySettings,
  liftSuspension,
  listPenalties,
  resolvePenalty,
  savePenaltySettings,
  setProviderOffline,
  sumUnpaid,
  suspendProvider,
} from "../repositories/penalty.repository.js";
import { findProviderByUserId } from "../repositories/provider.repository.js";
import { notifyPenalty, notifyPenaltySettled } from "./notifications/notification.service.js";
import { emitToUser } from "../sockets/emitter.js";
import { httpError } from "../utils/httpError.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const rupees = (n) => `Rs ${Number(n).toLocaleString("en-PK")}`;
const dateText = (d) => new Date(d).toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" });

export const PENALTY_REASON_LABELS = {
  CANCELLATION: "Cancelled a job",
  REPEATED_CANCELLATION: "Repeated cancellations",
  MISUSE: "Misuse of the platform",
  POLICY_VIOLATION: "Policy violation",
  OTHER: "Other",
};

const toPenalty = (p) => ({
  id: p.id,
  provider: p.provider,
  jobId: p.jobId,
  reportId: p.reportId,
  reason: p.reason,
  reasonLabel: PENALTY_REASON_LABELS[p.reason],
  amount: p.amount,
  note: p.note,
  status: p.status,
  automatic: p.issuedById == null,
  issuedBy: p.issuedBy?.fullName ?? null,
  resolvedAt: p.resolvedAt,
  resolvedBy: p.resolvedBy?.fullName ?? null,
  resolutionNote: p.resolutionNote,
  createdAt: p.createdAt,
});

// ---- rules ----
export const getSettings = () => getPenaltySettings();

export async function updateSettings(adminId, values) {
  await savePenaltySettings(values, adminId);
  return getPenaltySettings();
}

// ---- automatic penalties (inside the cancellation transaction) ----
export async function applyCancellationPenalties(tx, { providerId, jobId, cancelledAt }) {
  const s = await getPenaltySettings(tx);
  const penalties = [];
  let suspendedUntil = null;

  if (s.cancellationFee > 0) {
    penalties.push(await createPenalty({ providerId, jobId, reason: "CANCELLATION", amount: s.cancellationFee, note: "Job cancelled after the customer accepted the offer" }, tx));
  }
  if (s.repeatCount > 0) {
    // Includes this cancellation (already saved in this transaction). Applies at the limit, and again
    // each time the count reaches another multiple of it.
    const count = await countCancelledJobs(providerId, new Date(cancelledAt.getTime() - s.repeatWindowDays * DAY_MS), tx);
    if (count >= s.repeatCount && count % s.repeatCount === 0) {
      const note = `${count} cancellations in ${s.repeatWindowDays} days`;
      if (s.repeatFee > 0) penalties.push(await createPenalty({ providerId, jobId, reason: "REPEATED_CANCELLATION", amount: s.repeatFee, note }, tx));
      if (s.suspensionDays > 0) {
        const standing = await findProviderStanding(providerId, tx);
        const from = standing?.suspendedUntil && standing.suspendedUntil > cancelledAt ? standing.suspendedUntil : cancelledAt;
        suspendedUntil = new Date(from.getTime() + s.suspensionDays * DAY_MS);
        await suspendProvider(providerId, suspendedUntil, tx);
      }
    }
  }
  const dues = await sumUnpaid(providerId, tx);
  if (dues > s.duesLimit) await setProviderOffline(providerId, tx);
  return { penalties, suspendedUntil, dues };
}

// After automatic or manual penalties: tell the business and refresh its screens.
export function announcePenalties(providerId, { penalties = [], suspendedUntil = null } = {}) {
  if (penalties.length === 0 && !suspendedUntil) return;
  notifyPenalty(providerId, { amount: penalties.reduce((sum, p) => sum + p.amount, 0), reasons: penalties.map((p) => PENALTY_REASON_LABELS[p.reason]), suspendedUntil });
  findProviderStanding(providerId)
    .then((p) => p && emitToUser(p.userId, "penalty:updated", { providerId }))
    .catch(() => {});
}

// ---- standing: dues, suspension and whether the business may go online ----
export async function getStanding(providerId, now = new Date()) {
  const [settings, dues, provider] = await Promise.all([getPenaltySettings(), sumUnpaid(providerId), findProviderStanding(providerId)]);
  const suspendedUntil = provider?.suspendedUntil && provider.suspendedUntil > now ? provider.suspendedUntil : null;
  const recentCancellations = await countCancelledJobs(providerId, new Date(now.getTime() - settings.repeatWindowDays * DAY_MS));
  let blockedReason = null;
  if (suspendedUntil) blockedReason = `Your business is suspended until ${dateText(suspendedUntil)} because of repeated cancellations.`;
  else if (dues > settings.duesLimit) blockedReason = `You have ${rupees(dues)} in unpaid penalties (limit ${rupees(settings.duesLimit)}). Pay them to go online again.`;
  return { dues, duesLimit: settings.duesLimit, suspendedUntil, recentCancellations, blocked: Boolean(blockedReason), blockedReason, settings };
}

// ---- provider: own penalties ----
export async function getMyPenalties(userId) {
  const provider = await findProviderByUserId(userId);
  if (!provider) throw httpError(404, "Business profile not found");
  const [standing, penalties] = await Promise.all([getStanding(provider.id), listPenalties({ providerId: provider.id })]);
  return { standing, penalties: penalties.map(toPenalty) };
}

// ---- admin ----
export async function adminListPenalties({ status, providerId }) {
  const rows = await listPenalties({ ...(status && { status }), ...(providerId && { providerId }) });
  return rows.map(toPenalty);
}

export async function adminAddPenalty(adminId, providerId, { reason, amount, note }) {
  const provider = await findProviderStanding(providerId);
  if (!provider) throw httpError(404, "Business not found");
  const penalty = await createPenalty({ providerId, reason, amount, note, issuedById: adminId });
  const standing = await getStanding(providerId);
  if (standing.dues > standing.duesLimit) await setProviderOffline(providerId);
  announcePenalties(providerId, { penalties: [penalty] });
  return toPenalty(penalty);
}

export async function adminSettlePenalty(adminId, penaltyId, status, note) {
  const existing = await findPenalty(penaltyId);
  if (!existing) throw httpError(404, "Penalty not found");
  if (!(await resolvePenalty(penaltyId, status, adminId, note))) throw httpError(409, "This penalty is already paid or waived");
  notifyPenaltySettled(existing.providerId, { amount: existing.amount, status });
  const provider = await findProviderStanding(existing.providerId);
  if (provider) emitToUser(provider.userId, "penalty:updated", { providerId: provider.id });
  return toPenalty(await findPenalty(penaltyId));
}

export async function adminLiftSuspension(providerId) {
  const provider = await findProviderStanding(providerId);
  if (!provider) throw httpError(404, "Business not found");
  await liftSuspension(providerId);
  emitToUser(provider.userId, "penalty:updated", { providerId });
  return getStanding(providerId);
}
