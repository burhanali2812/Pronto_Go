import { api } from "./api.js";

// 50 at a time: the page groups them, so one request can use several.
export const listNotifications = (before) => api.get("/notifications", { params: { limit: 50, ...(before && { before }) } }).then((r) => r.data.data);
export const markNotificationRead = (id) => api.post(`/notifications/${id}/read`).then((r) => r.data.data);
export const markAllNotificationsRead = () => api.post("/notifications/read-all").then((r) => r.data.data);
export const registerDeviceToken = (token) => api.post("/notifications/devices", { token });
export const unregisterDeviceToken = (token) => api.delete("/notifications/devices", { data: { token } });
