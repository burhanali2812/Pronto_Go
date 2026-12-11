import { api } from "./api.js";
import { remember } from "../utils/cache.js";

const base = "/providers/me/workers";
export const listWorkers = () => remember("workers", () => api.get(base).then((r) => r.data.data.workers));
export const getWorker = (id) => api.get(`${base}/${id}`).then((r) => r.data.data.worker);
export const createWorker = (body) => api.post(base, body).then((r) => r.data.data); // { worker, temporaryPassword }
export const updateWorker = (id, body) => api.patch(`${base}/${id}`, body).then((r) => r.data.data.worker);
export const setWorkerAvailability = (id, status) => api.patch(`${base}/${id}/availability`, { status }).then((r) => r.data.data.worker);
export const deactivateWorker = (id) => api.post(`${base}/${id}/deactivate`).then((r) => r.data.data.worker);
export const reactivateWorker = (id) => api.post(`${base}/${id}/reactivate`).then((r) => r.data.data.worker);
export const resetWorkerPassword = (id) => api.post(`${base}/${id}/reset-password`).then((r) => r.data.data.temporaryPassword);

export const setProviderOnline = (isOnline) => api.patch("/providers/me/online", { isOnline }).then((r) => r.data.data);
export const setMyAvailability = (status) => api.patch("/workers/me/availability", { status }).then((r) => r.data.data.status);
