import { Prisma } from "@prisma/client";
import { prisma } from "../config/prisma.js";

const KM_PER_DEG_LAT = 111.32;

// Visible shops: approved provider, active account, business set up. Online status is not required
// (shop discovery is separate from request matching).
export function findNearbyShops({ latitude, longitude, radiusKm, q, categoryId, limit = 50 }) {
  const dLat = radiusKm / KM_PER_DEG_LAT;
  const dLng = radiusKm / (KM_PER_DEG_LAT * Math.max(Math.cos((latitude * Math.PI) / 180), 0.01));
  const nameFilter = q ? Prisma.sql`AND (p.business_name ILIKE ${`%${q}%`} OR p.description ILIKE ${`%${q}%`})` : Prisma.empty;
  const categoryFilter = categoryId
    ? Prisma.sql`AND EXISTS (SELECT 1 FROM provider_categories pc WHERE pc.provider_id = p.id AND pc.category_id = ${categoryId}::uuid)`
    : Prisma.empty;
  return prisma.$queryRaw`
    SELECT id, distance_km AS "distanceKm" FROM (
      SELECT p.id,
        2 * 6371 * asin(sqrt(
          power(sin(radians(p.latitude - ${latitude}) / 2), 2) +
          cos(radians(${latitude})) * cos(radians(p.latitude)) * power(sin(radians(p.longitude - ${longitude}) / 2), 2)
        )) AS distance_km
      FROM provider_profiles p
      JOIN users u ON u.id = p.user_id
      WHERE p.verification_status = 'APPROVED'
        AND u.status = 'ACTIVE'
        AND p.business_name IS NOT NULL
        AND p.latitude BETWEEN ${latitude - dLat} AND ${latitude + dLat}
        AND p.longitude BETWEEN ${longitude - dLng} AND ${longitude + dLng}
        ${nameFilter}
        ${categoryFilter}
    ) shops
    WHERE distance_km <= ${radiusKm}
    ORDER BY distance_km
    LIMIT ${limit}`;
}

const shopSelect = {
  id: true,
  businessName: true,
  description: true,
  businessPhone: true,
  addressLine: true,
  city: true,
  latitude: true,
  longitude: true,
  isOnline: true,
  verificationStatus: true,
  user: { select: { phone: true, status: true } },
  categories: { select: { category: { select: { id: true, name: true, icon: true } } } },
  _count: { select: { catalogItems: { where: { isActive: true } } } },
};

export function findShopsByIds(ids) {
  return prisma.providerProfile.findMany({ where: { id: { in: ids } }, select: shopSelect });
}

export function findShop(id) {
  return prisma.providerProfile.findUnique({
    where: { id },
    select: { ...shopSelect, catalogItems: { where: { isActive: true }, orderBy: [{ type: "asc" }, { name: "asc" }], select: itemSelect } },
  });
}

export function findFavoriteIds(userId, providerIds) {
  return prisma.favoriteShop
    .findMany({ where: { userId, ...(providerIds ? { providerId: { in: providerIds } } : {}) }, orderBy: { createdAt: "desc" }, select: { providerId: true } })
    .then((rows) => rows.map((r) => r.providerId));
}

export function addFavorite(userId, providerId) {
  return prisma.favoriteShop.upsert({ where: { userId_providerId: { userId, providerId } }, create: { userId, providerId }, update: {} });
}

export function removeFavorite(userId, providerId) {
  return prisma.favoriteShop.deleteMany({ where: { userId, providerId } });
}

// ---- recently visited (customer) ----
const RECENT_KEEP = 10; // rows kept per customer; the page shows fewer

export async function recordShopView(userId, providerId) {
  const now = new Date();
  await prisma.recentShopView.upsert({
    where: { userId_providerId: { userId, providerId } },
    create: { userId, providerId, viewedAt: now },
    update: { viewedAt: now },
  });
  const old = await prisma.recentShopView.findMany({ where: { userId }, orderBy: { viewedAt: "desc" }, skip: RECENT_KEEP, select: { providerId: true } });
  if (old.length) await prisma.recentShopView.deleteMany({ where: { userId, providerId: { in: old.map((r) => r.providerId) } } });
}

export function findRecentShopIds(userId) {
  return prisma.recentShopView
    .findMany({ where: { userId }, orderBy: { viewedAt: "desc" }, take: RECENT_KEEP, select: { providerId: true } })
    .then((rows) => rows.map((r) => r.providerId));
}

// ---- catalog (provider) ----
const itemSelect = { id: true, type: true, name: true, description: true, priceAmount: true, imageUrl: true, imagePublicId: true, isActive: true, createdAt: true };

export function listCatalog(providerId) {
  return prisma.shopCatalogItem.findMany({ where: { providerId }, orderBy: [{ isActive: "desc" }, { type: "asc" }, { name: "asc" }], select: itemSelect });
}

export function countCatalog(providerId) {
  return prisma.shopCatalogItem.count({ where: { providerId } });
}

export function findCatalogItem(providerId, id) {
  return prisma.shopCatalogItem.findFirst({ where: { id, providerId }, select: itemSelect });
}

export function createCatalogItem(providerId, data) {
  return prisma.shopCatalogItem.create({ data: { ...data, providerId }, select: itemSelect });
}

export function updateCatalogItem(id, data) {
  return prisma.shopCatalogItem.update({ where: { id }, data, select: itemSelect });
}

export function deleteCatalogItem(id) {
  return prisma.shopCatalogItem.delete({ where: { id } });
}
