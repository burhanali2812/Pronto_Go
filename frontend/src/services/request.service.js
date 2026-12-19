import { api } from "./api.js";
import { remember } from "../utils/cache.js";
import { compressImage } from "../utils/compressImage.js";

export const fetchRequestOptions = () => api.get("/requests/options").then((r) => r.data.data.options);
// Services that can be added to the current choice (one business offers them all together).
export const fetchCombinable = (categoryIds) =>
  api.get("/requests/combinable", { params: { categoryIds: categoryIds.join(",") } }).then((r) => r.data.data.categoryIds);
export const fetchAddresses = () => api.get("/addresses").then((r) => r.data.data.addresses);

export async function uploadRequestImage(file, onProgress) {
  const form = new FormData();
  form.append("file", await compressImage(file));
  return api
    .post("/requests/images", form, {
      timeout: 90000,
      onUploadProgress: (e) => e.total && onProgress?.(Math.round((e.loaded / e.total) * 100)),
    })
    .then((r) => r.data.data.image);
}
// Copies a photo from one of the customer's earlier requests into a new unsent photo.
export async function copyRequestImage(id, onProgress) {
  const { data: blob } = await api.get(`/requests/images/${id}/file`, { responseType: "blob", timeout: 60000 });
  return uploadRequestImage(new File([blob], "photo", { type: blob.type }), onProgress);
}
export const deleteRequestImage = (id) => api.delete(`/requests/images/${id}`);

export function transcribeVoice(blob) {
  const ext = blob.type.includes("mp4") ? "m4a" : blob.type.includes("ogg") ? "ogg" : "webm";
  const form = new FormData();
  form.append("audio", blob, `voice.${ext}`);
  return api.post("/speech/transcribe", form, { timeout: 60000 }).then((r) => r.data.data);
}

// Submitting also converts the description and finds providers, so allow longer than the default.
export const createRequest = (body) => api.post("/requests", body, { timeout: 45000 }).then((r) => r.data.data.request);
export const listRequests = () => remember("requests", () => api.get("/requests").then((r) => r.data.data.requests));
export const getRequest = (id) => api.get(`/requests/${id}`).then((r) => r.data.data.request);
export const expandRequest = (id, radiusKm) => api.post(`/requests/${id}/expand`, { radiusKm }, { timeout: 45000 }).then((r) => r.data.data.request);
export const acceptOffer = (id, offerId) => api.post(`/requests/${id}/offers/${offerId}/accept`, null, { timeout: 45000 }).then((r) => r.data.data.request);
export const rejectOffer = (id, offerId) => api.post(`/requests/${id}/offers/${offerId}/reject`).then((r) => r.data.data.request);
// note: optional, for the business when an assigned job is cancelled.
export const cancelRequest = (id, note) => api.post(`/requests/${id}/cancel`, note ? { note } : {}).then((r) => r.data.data.request);

// Customer: report a problem with the job on this request.
export const reportJob = (requestId, body) => api.post(`/requests/${requestId}/report`, body).then((r) => r.data.data.report);
