import { api } from "./api.js";

export const listProviders = (params) => api.get("/admin/providers", { params }).then((r) => r.data.data);
export const getProvider = (id) => api.get(`/admin/providers/${id}`).then((r) => r.data.data.provider);
export const approveProvider = (id) => api.post(`/admin/providers/${id}/approve`).then((r) => r.data.data.provider);
export const rejectProvider = (id, reason) => api.post(`/admin/providers/${id}/reject`, { reason }).then((r) => r.data.data.provider);

// Penalties and reports (decision 2026-12-13)
export const getPenaltySettings = () => api.get("/admin/penalty-settings").then((r) => r.data.data.settings);
export const savePenaltySettings = (body) => api.put("/admin/penalty-settings", body).then((r) => r.data.data.settings);
export const listPenalties = (params) => api.get("/admin/penalties", { params }).then((r) => r.data.data.penalties);
export const addPenalty = (providerId, body) => api.post(`/admin/providers/${providerId}/penalties`, body).then((r) => r.data.data.penalty);
export const markPenaltyPaid = (id, note) => api.post(`/admin/penalties/${id}/paid`, note ? { note } : {}).then((r) => r.data.data.penalty);
export const waivePenalty = (id, note) => api.post(`/admin/penalties/${id}/waive`, note ? { note } : {}).then((r) => r.data.data.penalty);
export const liftSuspension = (providerId) => api.post(`/admin/providers/${providerId}/lift-suspension`).then((r) => r.data.data.standing);
export const listReports = (params) => api.get("/admin/reports", { params }).then((r) => r.data.data.reports);
export const getReport = (id) => api.get(`/admin/reports/${id}`).then((r) => r.data.data.report);
export const closeReport = (id, body) => api.post(`/admin/reports/${id}/close`, body).then((r) => r.data.data.report);
