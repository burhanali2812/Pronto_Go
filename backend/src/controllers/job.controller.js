import * as jobService from "../services/job.service.js";
import { decideMyRevisedPrice } from "../services/request.service.js";
import { sendSuccess } from "../utils/response.js";

const handle = (fn, status = 200) => async (req, res, next) => {
  try {
    sendSuccess(res, await fn(req), status);
  } catch (error) {
    next(error);
  }
};

const scope = (req) => req.validatedQuery.scope;

// Worker (assigned jobs only)
export const workerList = handle(async (req) => ({ jobs: await jobService.listWorkerJobs(req.user.id, scope(req)) }));
export const workerGet = handle(async (req) => ({ job: await jobService.getWorkerJob(req.user.id, req.params.id) }));
export const confirm = handle(async (req) => ({ job: await jobService.confirmJob(req.user.id, req.params.id) }));
export const onTheWay = handle(async (req) => ({ job: await jobService.startTravel(req.user.id, req.params.id) }));
export const location = handle(async (req) => ({ location: await jobService.shareWorkerLocation(req.user.id, req.params.id, req.body) }));
export const arrived = handle(async (req) => ({ job: await jobService.markArrived(req.user.id, req.params.id) }));
export const inspection = handle(async (req) => ({ job: await jobService.reportInspection(req.user.id, req.params.id, req.body) }));
export const addPhoto = handle(async (req) => ({ job: await jobService.addCompletionPhoto(req.user.id, req.params.id, req.file.buffer) }), 201);
export const removePhoto = handle(async (req) => ({ job: await jobService.removeCompletionPhoto(req.user.id, req.params.id, req.params.photoId) }));
export const complete = handle(async (req) => ({ job: await jobService.completeJob(req.user.id, req.params.id) }));
export const payment = handle(async (req) => ({ job: await jobService.collectPayment(req.user.id, req.params.id, req.body.amount) }));

// Provider (view only)
export const providerList = handle(async (req) => ({ jobs: await jobService.listProviderJobs(req.user.id, scope(req)) }));
export const providerGet = handle(async (req) => ({ job: await jobService.getProviderJob(req.user.id, req.params.id) }));

// Customer
export const decidePrice = handle(async (req) => ({ request: await decideMyRevisedPrice(req.user.id, req.params.id, req.body.approve) }));

// Completion photo file
export async function photoFile(req, res, next) {
  try {
    const file = await jobService.getJobPhotoFile(req.params.id, req.user);
    res.set({ "Content-Type": file.contentType, "Cache-Control": "private, no-store", "Cross-Origin-Resource-Policy": "same-site" });
    res.send(file.buffer);
  } catch (error) {
    next(error);
  }
}
