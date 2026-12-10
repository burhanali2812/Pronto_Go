import { api } from "./api.js";

export const listNotifications = (before) => api.get("/notifications", { params: before ? { before } : {} }).then((r) => r.data.data);
export const markNotificationRead = (id) => api.post(`/notifications/${id}/read`).then((r) => r.data.data);
export const markAllNotificationsRead = () => api.post("/notifications/read-all").then((r) => r.data.data);
export const registerDeviceToken = (token) => api.post("/notifications/devices", { token });
export const unregisterDeviceToken = (token) => api.delete("/notifications/devices", { data: { token } });
