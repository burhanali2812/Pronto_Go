// Shop Discovery (CLAUDE.md §17). Separate from request matching: customers browse approved
// businesses, see their catalog and contact details, and keep favorites.
import {
  addFavorite,
  countCatalog,
  createCatalogItem,
  deleteCatalogItem,
  findCatalogItem,
  findFavoriteIds,
  findNearbyShops,
  findShop,
  findShopsByIds,
  findRecentShopIds,
  listCatalog,
  recordShopView,
  removeFavorite,
  updateCatalogItem,
} from "../repositories/shop.repository.js";
import { findProviderByUserId } from "../repositories/provider.repository.js";
import { deleteStoredImage, storePublicImage } from "./storage/storage.service.js";
import { sanitizeImage } from "../utils/image.js";
import { httpError } from "../utils/httpError.js";

export const MAX_CATALOG_ITEMS = 100;
export const RECENT_SHOPS_SHOWN = 4;

const round1 = (n) => (n == null ? null : Math.round(n * 10) / 10);
const isVisible = (p) => p && p.verificationStatus === "APPROVED" && p.user.status === "ACTIVE" && p.businessName;

function toShopCard(p, { distanceKm = null, favorite = false } = {}) {
  return {
    id: p.id,
    name: p.businessName,
    about: p.description,
    city: p.city,
    addressLine: p.addressLine,
    isOpen: p.isOnline,
    categories: p.categories.map((c) => c.category),
    itemCount: p._count.catalogItems,
    distanceKm: round1(distanceKm),
    favorite,
  };
}

const toItem = (i) => ({ id: i.id, type: i.type, name: i.name, description: i.description, priceAmount: i.priceAmount, imageUrl: i.imageUrl, isActive: i.isActive });

export async function searchShops(userId, query) {
  const rows = await findNearbyShops(query);
  const ids = rows.map((r) => r.id);
  if (ids.length === 0) return [];
  const [shops, favorites] = await Promise.all([findShopsByIds(ids), findFavoriteIds(userId, ids)]);
  const byId = new Map(shops.map((s) => [s.id, s]));
  return rows.filter((r) => byId.has(r.id)).map((r) => toShopCard(byId.get(r.id), { distanceKm: r.distanceKm, favorite: favorites.includes(r.id) }));
}

export async function getShop(userId, id) {
  const shop = await findShop(id);
  if (!isVisible(shop)) throw httpError(404, "Shop not found");
  const [favorite] = await findFavoriteIds(userId, [id]);
  // Remember the visit for "Recently visited"; never fail the page because of it.
  recordShopView(userId, id).catch((error) => console.error("Recording shop visit failed:", error.message));
  return {
    ...toShopCard(shop, { favorite: Boolean(favorite) }),
    phone: shop.businessPhone || shop.user.phone,
    latitude: shop.latitude,
    longitude: shop.longitude,
    items: shop.catalogItems.map(toItem),
  };
}

export async function listFavoriteShops(userId) {
  const ids = await findFavoriteIds(userId);
  if (ids.length === 0) return [];
  const shops = await findShopsByIds(ids);
  const byId = new Map(shops.map((s) => [s.id, s]));
  return ids.map((id) => byId.get(id)).filter(isVisible).map((s) => toShopCard(s, { favorite: true }));
}

// The last few shops this customer opened, newest first (shops no longer visible are skipped).
export async function listRecentShops(userId) {
  const ids = await findRecentShopIds(userId);
  if (ids.length === 0) return [];
  const [shops, favorites] = await Promise.all([findShopsByIds(ids), findFavoriteIds(userId, ids)]);
  const byId = new Map(shops.map((s) => [s.id, s]));
  return ids
    .map((id) => byId.get(id))
    .filter(isVisible)
    .slice(0, RECENT_SHOPS_SHOWN)
    .map((s) => toShopCard(s, { favorite: favorites.includes(s.id) }));
}

export async function setFavorite(userId, providerId, favorite) {
  if (favorite) {
    const shop = await findShop(providerId);
    if (!isVisible(shop)) throw httpError(404, "Shop not found");
    await addFavorite(userId, providerId);
  } else {
    await removeFavorite(userId, providerId);
  }
  return { favorite };
}

// ---- provider: own catalog ----
async function requireProvider(userId) {
  const provider = await findProviderByUserId(userId);
  if (!provider) throw httpError(404, "Business profile not found");
  return provider;
}

async function requireItem(providerId, itemId) {
  const item = await findCatalogItem(providerId, itemId);
  if (!item) throw httpError(404, "Item not found");
  return item;
}

export async function getMyCatalog(userId) {
  const provider = await requireProvider(userId);
  return {
    visible: provider.verificationStatus === "APPROVED",
    about: provider.description,
    items: (await listCatalog(provider.id)).map(toItem),
    maxItems: MAX_CATALOG_ITEMS,
  };
}

export async function addCatalogItem(userId, input) {
  const provider = await requireProvider(userId);
  if ((await countCatalog(provider.id)) >= MAX_CATALOG_ITEMS) throw httpError(400, `You can add up to ${MAX_CATALOG_ITEMS} items`);
  return toItem(await createCatalogItem(provider.id, { ...input, priceAmount: input.priceAmount ?? null }));
}

export async function editCatalogItem(userId, itemId, changes) {
  const provider = await requireProvider(userId);
  await requireItem(provider.id, itemId);
  return toItem(await updateCatalogItem(itemId, changes));
}

export async function removeCatalogItem(userId, itemId) {
  const provider = await requireProvider(userId);
  const item = await requireItem(provider.id, itemId);
  await deleteCatalogItem(itemId);
  if (item.imagePublicId) await deleteStoredImage({ publicId: item.imagePublicId, deliveryType: "upload" });
}

export async function setCatalogItemImage(userId, itemId, buffer) {
  const provider = await requireProvider(userId);
  const item = await requireItem(provider.id, itemId);
  const stored = await storePublicImage(await sanitizeImage(buffer), { subfolder: `shops/${provider.id}`, tags: ["shop-catalog"] });
  let updated;
  try {
    updated = await updateCatalogItem(itemId, { imagePublicId: stored.publicId, imageUrl: stored.url });
  } catch (error) {
    await deleteStoredImage(stored);
    throw error;
  }
  if (item.imagePublicId) await deleteStoredImage({ publicId: item.imagePublicId, deliveryType: "upload" });
  return toItem(updated);
}

export async function removeCatalogItemImage(userId, itemId) {
  const provider = await requireProvider(userId);
  const item = await requireItem(provider.id, itemId);
  const updated = await updateCatalogItem(itemId, { imagePublicId: null, imageUrl: null });
  if (item.imagePublicId) await deleteStoredImage({ publicId: item.imagePublicId, deliveryType: "upload" });
  return toItem(updated);
}
