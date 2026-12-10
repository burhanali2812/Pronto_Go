import { api } from "./api.js";

export const fetchMyProvider = () => api.get("/providers/me").then((r) => r.data.data.provider);
export const updateMyProvider = (body) => api.patch("/providers/me", body).then((r) => r.data.data.provider);

// type: "cnic-front" | "utility-bill". OCR runs on upload, so allow a longer timeout.
export function uploadDocument(type, file, onProgress) {
  const form = new FormData();
  form.append("file", file);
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
