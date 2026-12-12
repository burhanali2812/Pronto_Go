import { api } from "./api.js";
import { compressImage } from "../utils/compressImage.js";

// Customer
export const searchShops = (params) => api.get("/shops", { params }).then((r) => r.data.data.shops);
export const listRecentShops = () => api.get("/shops/recent").then((r) => r.data.data.shops);
export const listFavoriteShops = () => api.get("/shops/favorites").then((r) => r.data.data.shops);
export const getShop = (id) => api.get(`/shops/${id}`).then((r) => r.data.data.shop);
export const setFavorite = (id, favorite) => (favorite ? api.put(`/shops/${id}/favorite`) : api.delete(`/shops/${id}/favorite`)).then((r) => r.data.data.favorite);

// Provider
const base = "/providers/me/shop";
export const getMyShop = () => api.get(base).then((r) => r.data.data);
export const saveAbout = (description) => api.patch("/providers/me", { description }).then((r) => r.data.data);
export const addItem = (body) => api.post(`${base}/items`, body).then((r) => r.data.data.item);
export const updateItem = (id, body) => api.patch(`${base}/items/${id}`, body).then((r) => r.data.data.item);
export const deleteItem = (id) => api.delete(`${base}/items/${id}`);
export async function uploadItemImage(id, file) {
  const form = new FormData();
  form.append("file", await compressImage(file));
  return api.put(`${base}/items/${id}/image`, form, { timeout: 90000 }).then((r) => r.data.data.item);
}
export const removeItemImage = (id) => api.delete(`${base}/items/${id}/image`).then((r) => r.data.data.item);
