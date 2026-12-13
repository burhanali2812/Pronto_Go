import { api } from "./api.js";
import { remember } from "../utils/cache.js";

export const fetchMe = () => api.get("/auth/me").then((r) => r.data.data);
export const login = (body) => api.post("/auth/login", body).then((r) => r.data.data);
// Sign-up step 1: checks the details and emails a code. { email, codeRequired }
export const sendSignupCode = (body) => api.post("/auth/register/send-code", body).then((r) => r.data.data);
export const registerCustomer = (body) => api.post("/auth/register/customer", body).then((r) => r.data.data);
export const registerProvider = (body) => api.post("/auth/register/provider", body).then((r) => r.data.data);
export const logout = () => api.post("/auth/logout");

export const updateMe = (body) => api.patch("/users/me", body).then((r) => r.data.data.user);
export const changePassword = (body) => api.post("/users/me/password", body);
export const updateProviderProfile = (body) => api.patch("/providers/me", body).then((r) => r.data.data.provider);
export const fetchCategories = () => remember("categories", () => api.get("/categories").then((r) => r.data.data.categories));
