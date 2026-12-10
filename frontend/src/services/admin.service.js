import { api } from "./api.js";

export const listProviders = (params) => api.get("/admin/providers", { params }).then((r) => r.data.data);
export const getProvider = (id) => api.get(`/admin/providers/${id}`).then((r) => r.data.data.provider);
export const approveProvider = (id) => api.post(`/admin/providers/${id}/approve`).then((r) => r.data.data.provider);
export const rejectProvider = (id, reason) => api.post(`/admin/providers/${id}/reject`, { reason }).then((r) => r.data.data.provider);
