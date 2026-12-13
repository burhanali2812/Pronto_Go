// Customer reports about a job (misuse, policy problems), reviewed by an admin (decision 2026-12-13).
import { closeReport, createReport, findReport, findReportForJob, listReports } from "../repositories/penalty.repository.js";
import { findJobForRequest } from "../repositories/job.repository.js";
import { findCustomerRequest } from "../repositories/request.repository.js";
import { notifyAdminsOfReport, notifyReportClosed } from "./notifications/notification.service.js";
import { PENALTY_REASON_LABELS, announcePenalties, getStanding } from "./penalty.service.js";
import { setProviderOffline } from "../repositories/penalty.repository.js";
import { httpError } from "../utils/httpError.js";

export const REPORT_REASON_LABELS = {
  NO_SHOW: "Worker did not come",
  RUDE_BEHAVIOUR: "Rude or unprofessional behaviour",
  OVERCHARGING: "Asked for more money than agreed",
  POOR_WORK: "Poor quality work",
  SAFETY: "Safety concern",
  OTHER: "Something else",
};

// Reports can be made from acceptance until this long after the job last changed.
export const REPORT_WINDOW_DAYS = 7;

const toReport = (r) => ({
  id: r.id,
  jobId: r.jobId,
  requestId: r.job.requestId,
  reason: r.reason,
  reasonLabel: REPORT_REASON_LABELS[r.reason],
  note: r.note,
  status: r.status,
  createdAt: r.createdAt,
  resolvedAt: r.resolvedAt,
  resolvedBy: r.resolvedBy?.fullName ?? null,
  resolutionNote: r.resolutionNote,
  customer: r.customer,
  provider: r.provider,
  job: { id: r.job.id, status: r.job.status, agreedPrice: r.job.agreedPrice, createdAt: r.job.createdAt, workerName: r.job.worker.user.fullName, category: r.job.request.category?.name ?? null },
  penalties: r.penalties.map((p) => ({ ...p, reasonLabel: PENALTY_REASON_LABELS[p.reason] })),
});

// Customer-facing summary (no admin notes about other parties beyond the outcome).
export const toCustomerReport = (r) => r && { id: r.id, reason: r.reason, reasonLabel: REPORT_REASON_LABELS[r.reason], status: r.status, createdAt: r.createdAt };

export async function reportJob(customerId, requestId, { reason, note }) {
  const request = await findCustomerRequest(requestId, customerId);
  if (!request) throw httpError(404, "Request not found");
  const job = await findJobForRequest(requestId);
  if (!job) throw httpError(409, "You can report a problem once an offer is accepted");
  if (Date.now() - new Date(job.updatedAt).getTime() > REPORT_WINDOW_DAYS * 24 * 60 * 60 * 1000) {
    throw httpError(409, `Problems can be reported up to ${REPORT_WINDOW_DAYS} days after the job`);
  }
  if (await findReportForJob(job.id)) throw httpError(409, "You have already reported this job");
  let report;
  try {
    report = await createReport({ jobId: job.id, customerId, providerId: job.providerId, reason, note: note || null });
  } catch (error) {
    if (error?.code === "P2002") throw httpError(409, "You have already reported this job");
    throw error;
  }
  notifyAdminsOfReport(report.id);
  return toCustomerReport(report);
}

export async function adminListReports({ status }) {
  return (await listReports(status ? { status } : {})).map(toReport);
}

export async function adminGetReport(id) {
  const report = await findReport(id);
  if (!report) throw httpError(404, "Report not found");
  return toReport(report);
}

// action RESOLVE (optionally with a penalty for the business) or DISMISS.
export async function adminCloseReport(adminId, id, { action, note, penalty }) {
  const report = await findReport(id);
  if (!report) throw httpError(404, "Report not found");
  if (action === "DISMISS" && penalty) throw httpError(400, "A dismissed report cannot add a penalty");
  const result = await closeReport({
    reportId: id,
    status: action === "RESOLVE" ? "RESOLVED" : "DISMISSED",
    adminId,
    note,
    penalty: penalty && { providerId: report.provider.id, jobId: report.jobId, reportId: id, reason: penalty.reason, amount: penalty.amount, note: penalty.note || note || null, issuedById: adminId },
  });
  if (!result) throw httpError(409, "This report has already been reviewed");
  if (penalty) {
    const standing = await getStanding(report.provider.id);
    if (standing.dues > standing.duesLimit) await setProviderOffline(report.provider.id);
    announcePenalties(report.provider.id, { penalties: [result] });
  }
  notifyReportClosed(id);
  return toReport(await findReport(id));
}
