import * as shops from "../services/shop.service.js";
import { sendSuccess } from "../utils/response.js";

const handle = (fn, status = 200) => async (req, res, next) => {
  try {
    sendSuccess(res, await fn(req), status);
  } catch (error) {
    next(error);
  }
};

// Customer
export const search = handle(async (req) => ({ shops: await shops.searchShops(req.user.id, req.validatedQuery) }));
export const recent = handle(async (req) => ({ shops: await shops.listRecentShops(req.user.id) }));
export const favorites = handle(async (req) => ({ shops: await shops.listFavoriteShops(req.user.id) }));
export const get = handle(async (req) => ({ shop: await shops.getShop(req.user.id, req.params.id) }));
export const favorite = handle((req) => shops.setFavorite(req.user.id, req.params.id, true));
export const unfavorite = handle((req) => shops.setFavorite(req.user.id, req.params.id, false));

// Provider
export const myCatalog = handle((req) => shops.getMyCatalog(req.user.id));
export const addItem = handle(async (req) => ({ item: await shops.addCatalogItem(req.user.id, req.body) }), 201);
export const editItem = handle(async (req) => ({ item: await shops.editCatalogItem(req.user.id, req.params.id, req.body) }));
export const removeItem = handle(async (req) => {
  await shops.removeCatalogItem(req.user.id, req.params.id);
  return null;
});
export const setItemImage = handle(async (req) => ({ item: await shops.setCatalogItemImage(req.user.id, req.params.id, req.file.buffer) }));
export const removeItemImage = handle(async (req) => ({ item: await shops.removeCatalogItemImage(req.user.id, req.params.id) }));
