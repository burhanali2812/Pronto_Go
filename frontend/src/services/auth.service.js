import { api } from "./api.js";

export const fetchMe = () => api.get("/auth/me").then((r) => r.data.data);
export const login = (body) => api.post("/auth/login", body).then((r) => r.data.data);
export const registerCustomer = (body) => api.post("/auth/register/customer", body).then((r) => r.data.data);
export const registerProvider = (body) => api.post("/auth/register/provider", body).then((r) => r.data.data);
export const logout = () => api.post("/auth/logout");

export const updateMe = (body) => api.patch("/users/me", body).then((r) => r.data.data.user);
export const changePassword = (body) => api.post("/users/me/password", body);
export const updateProviderProfile = (body) => api.patch("/providers/me", body).then((r) => r.data.data.provider);
export const fetchCategories = () => api.get("/categories").then((r) => r.data.data.categories);
