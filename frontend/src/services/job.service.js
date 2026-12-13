import { api } from "./api.js";
import { remember } from "../utils/cache.js";
import { compressImage } from "../utils/compressImage.js";

// Worker: assigned jobs only. Each step returns the updated job.
const w = "/workers/me/jobs";
export const listMyJobs = (scope = "active") => remember(`my-jobs:${scope}`, () => api.get(w, { params: { scope } }).then((r) => r.data.data.jobs));
export const getMyJob = (id) => api.get(`${w}/${id}`).then((r) => r.data.data.job);
// Live position while travelling (sent by useShareLocation).
export const shareLocation = (id, coords) => api.post(`${w}/${id}/location`, coords, { timeout: 15000 });
export const jobStep = (id, action, body) => api.post(`${w}/${id}/${action}`, body ?? {}).then((r) => r.data.data.job);
export async function uploadJobPhoto(id, file, onProgress) {
  const form = new FormData();
  form.append("file", await compressImage(file));
  return api
    .post(`${w}/${id}/photos`, form, { timeout: 90000, onUploadProgress: (e) => e.total && onProgress?.(Math.round((e.loaded / e.total) * 100)) })
    .then((r) => r.data.data.job);
}
export const deleteJobPhoto = (id, photoId) => api.delete(`${w}/${id}/photos/${photoId}`).then((r) => r.data.data.job);

// Provider: view only.
export const listProviderJobs = (scope = "active") => remember(`provider-jobs:${scope}`, () => api.get("/providers/me/jobs", { params: { scope } }).then((r) => r.data.data.jobs));
export const getProviderJob = (id) => api.get(`/providers/me/jobs/${id}`).then((r) => r.data.data.job);

// Customer: answer a revised price.
export const decidePrice = (requestId, approve) => api.post(`/requests/${requestId}/price-decision`, { approve }).then((r) => r.data.data.request);

// Worker: cancel before work starts (a penalty may apply to the business).
export const cancelWorkerJob = (id, body) => api.post(`/workers/me/jobs/${id}/cancel`, body).then((r) => r.data.data.job);
