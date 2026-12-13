import { api } from "./api.js";
import { remember } from "../utils/cache.js";
import { compressImage } from "../utils/compressImage.js";

export const fetchMyProvider = () => api.get("/providers/me").then((r) => r.data.data.provider);
export const updatePreferences = (body) => api.patch("/providers/me/preferences", body).then((r) => r.data.data);
export const listIncomingRequests = () => remember("incoming", () => api.get("/providers/me/requests").then((r) => r.data.data));
export const listRequestWorkers = (id) => api.get(`/providers/me/requests/${id}/workers`).then((r) => r.data.data.workers);
export const reserveWorker = (id, workerId) => api.post(`/providers/me/requests/${id}/reservation`, { workerId }).then((r) => r.data.data.reservation);
export const cancelReservation = (id) => api.delete(`/providers/me/requests/${id}/reservation`);
export const submitOffer = (id, body) => api.post(`/providers/me/requests/${id}/offer`, body).then((r) => r.data.data.request);
export const withdrawOffer = (id) => api.post(`/providers/me/requests/${id}/offer/withdraw`).then((r) => r.data.data.request);
export const skipRequest = (id) => api.post(`/providers/me/requests/${id}/skip`);
export const getIncomingRequest = (id) => api.get(`/providers/me/requests/${id}`).then((r) => r.data.data.request);
export const updateMyProvider = (body) => api.patch("/providers/me", body).then((r) => r.data.data.provider);

// type: "cnic-front" | "utility-bill". OCR runs on upload, so allow a longer timeout.
export async function uploadDocument(type, file, onProgress) {
  const form = new FormData();
  form.append("file", await compressImage(file, "document"));
  return api
    .post(`/providers/me/documents/${type}`, form, {
      headers: { "Content-Type": "multipart/form-data" },
      timeout: 120000,
      onUploadProgress: (e) => e.total && onProgress?.(Math.round((e.loaded / e.total) * 100)),
    })
    .then((r) => r.data.data.provider);
}

export const submitVerification = (body) =>
  api.post("/providers/me/verification", body, { timeout: 60000 }).then((r) => r.data.data.provider);

// Penalties and job cancellation (decision 2026-12-13)
export const getMyPenalties = () => api.get("/providers/me/penalties").then((r) => r.data.data);
export const cancelProviderJob = (id, body) => api.post(`/providers/me/jobs/${id}/cancel`, body).then((r) => r.data.data.job);
