import * as penalties from "../services/penalty.service.js";
import * as reports from "../services/report.service.js";
import { cancelJobByProvider, cancelJobByWorker } from "../services/job.service.js";
import { sendSuccess } from "../utils/response.js";

const handle = (fn, status = 200) => async (req, res, next) => {
  try {
    sendSuccess(res, await fn(req), status);
  } catch (error) {
    next(error);
  }
};

// Cancellation (worker / provider) — penalties are applied automatically.
export const workerCancelJob = handle(async (req) => ({ job: await cancelJobByWorker(req.user.id, req.params.id, req.body) }));
export const providerCancelJob = handle(async (req) => ({ job: await cancelJobByProvider(req.user.id, req.params.id, req.body) }));

// Provider: own dues and penalties.
export const myPenalties = handle((req) => penalties.getMyPenalties(req.user.id));

// Customer: report a problem with the job on a request.
export const reportJob = handle(async (req) => ({ report: await reports.reportJob(req.user.id, req.params.id, req.body) }), 201);

// Admin
export const getSettings = handle(async () => ({ settings: await penalties.getSettings() }));
export const updateSettings = handle(async (req) => ({ settings: await penalties.updateSettings(req.user.id, req.body) }));
export const listPenalties = handle(async (req) => ({ penalties: await penalties.adminListPenalties(req.validatedQuery) }));
export const addPenalty = handle(async (req) => ({ penalty: await penalties.adminAddPenalty(req.user.id, req.params.id, req.body) }), 201);
export const markPaid = handle(async (req) => ({ penalty: await penalties.adminSettlePenalty(req.user.id, req.params.id, "PAID", req.body.note) }));
export const waive = handle(async (req) => ({ penalty: await penalties.adminSettlePenalty(req.user.id, req.params.id, "WAIVED", req.body.note) }));
export const liftSuspension = handle(async (req) => ({ standing: await penalties.adminLiftSuspension(req.params.id) }));
export const listReports = handle(async (req) => ({ reports: await reports.adminListReports(req.validatedQuery) }));
export const getReport = handle(async (req) => ({ report: await reports.adminGetReport(req.params.id) }));
export const closeReport = handle(async (req) => ({ report: await reports.adminCloseReport(req.user.id, req.params.id, req.body) }));
