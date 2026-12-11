import { prisma } from "../config/prisma.js";

export function listActiveCategories() {
  return prisma.serviceCategory.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      icon: true,
      services: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        select: { id: true, name: true },
      },
    },
  });
}

export function countActiveCategoriesByIds(ids) {
  return prisma.serviceCategory.count({ where: { id: { in: ids }, isActive: true } });
}

// ---- multi-service requests (decision 2026-12-12) ----
// A set of services "can be combined" when an approved provider (active account) offers all of them
// and has one active worker (active account) skilled in all of them. Live state (online, available,
// distance) is checked later by the broadcast, exactly as for single-service requests.

// Active categories that can be added to `selectedIds` (1–2 ids) and still form an offered combination.
export async function findCombinableCategoryIds(selectedIds) {
  const n = selectedIds.length;
  const rows = await prisma.$queryRaw`
    SELECT DISTINCT ws.category_id AS id
    FROM workers w
    JOIN users wu ON wu.id = w.user_id
    JOIN provider_profiles p ON p.id = w.provider_id
    JOIN users pu ON pu.id = p.user_id
    JOIN worker_skills ws ON ws.worker_id = w.id
    JOIN service_categories c ON c.id = ws.category_id
    WHERE w.is_active = true AND wu.status = 'ACTIVE'
      AND p.verification_status = 'APPROVED' AND pu.status = 'ACTIVE'
      AND c.is_active = true
      AND ws.category_id <> ALL(${selectedIds}::uuid[])
      AND EXISTS (SELECT 1 FROM provider_categories pc WHERE pc.provider_id = p.id AND pc.category_id = ws.category_id)
      AND (SELECT count(*) FROM worker_skills s2 WHERE s2.worker_id = w.id AND s2.category_id = ANY(${selectedIds}::uuid[])) = ${n}::int
      AND (SELECT count(*) FROM provider_categories pc WHERE pc.provider_id = p.id AND pc.category_id = ANY(${selectedIds}::uuid[])) = ${n}::int`;
  return rows.map((r) => r.id);
}

// True when the whole set (2–3 ids) is offered together by at least one approved provider.
export async function isCombinationOffered(categoryIds) {
  const n = categoryIds.length;
  const rows = await prisma.$queryRaw`
    SELECT EXISTS (
      SELECT 1 FROM workers w
      JOIN users wu ON wu.id = w.user_id
      JOIN provider_profiles p ON p.id = w.provider_id
      JOIN users pu ON pu.id = p.user_id
      WHERE w.is_active = true AND wu.status = 'ACTIVE'
        AND p.verification_status = 'APPROVED' AND pu.status = 'ACTIVE'
        AND (SELECT count(*) FROM worker_skills ws WHERE ws.worker_id = w.id AND ws.category_id = ANY(${categoryIds}::uuid[])) = ${n}::int
        AND (SELECT count(*) FROM provider_categories pc WHERE pc.provider_id = p.id AND pc.category_id = ANY(${categoryIds}::uuid[])) = ${n}::int
    ) AS ok`;
  return Boolean(rows[0]?.ok);
}
