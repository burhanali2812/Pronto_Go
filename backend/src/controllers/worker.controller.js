import * as workerService from "../services/worker.service.js";
import { sendSuccess } from "../utils/response.js";

const handle = (fn, status = 200) => async (req, res, next) => {
  try {
    sendSuccess(res, await fn(req), status);
  } catch (error) {
    next(error);
  }
};

// Provider-side
export const list = handle(async (req) => ({ workers: await workerService.listMyWorkers(req.user.id) }));
export const get = handle(async (req) => ({ worker: await workerService.getMyWorker(req.user.id, req.params.id) }));
export const create = handle((req) => workerService.addWorker(req.user.id, req.body), 201);
export const update = handle(async (req) => ({ worker: await workerService.editWorker(req.user.id, req.params.id, req.body) }));
export const setAvailability = handle(async (req) => ({
  worker: await workerService.setWorkerAvailabilityByProvider(req.user.id, req.params.id, req.body.status),
}));
export const deactivate = handle(async (req) => ({ worker: await workerService.deactivateMyWorker(req.user.id, req.params.id) }));
export const reactivate = handle(async (req) => ({ worker: await workerService.reactivateMyWorker(req.user.id, req.params.id) }));
export const resetPassword = handle((req) => workerService.resetWorkerPassword(req.user.id, req.params.id));

// Worker-side
export const setMyAvailability = handle((req) => workerService.setMyAvailability(req.user.id, req.body.status));
