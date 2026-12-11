// A request can be for up to 3 services (decision 2026-12-12). They live in request_categories
// (position 0 = main service, also kept in service_requests.category_id / service_id).
// Rows created before that table existed fall back to the main service.

export const servicesSelect = {
  orderBy: { position: "asc" },
  select: {
    categoryId: true,
    category: { select: { id: true, name: true, slug: true, icon: true } },
    service: { select: { id: true, name: true } },
  },
};

export const categoryIdsSelect = { orderBy: { position: "asc" }, select: { categoryId: true } };

// [{ category, service }] in the customer's order.
export function serviceList(r) {
  if (r.categories?.length) return r.categories.map((c) => ({ category: c.category, service: c.service ?? null }));
  return r.category ? [{ category: r.category, service: r.service ?? null }] : [];
}

export function requestCategoryIds(r) {
  if (r.categories?.length) return r.categories.map((c) => c.categoryId);
  return [r.categoryId];
}

// "Leaking pipe + Water Purifier" — problem type when chosen, otherwise the service name.
export function serviceTitle(r) {
  return serviceList(r)
    .map((s) => s.service?.name ?? s.category?.name)
    .filter(Boolean)
    .join(" + ");
}

// Prisma worker filter: skilled in every one of these categories (one worker does the whole job).
export function skilledInAll(categoryIds) {
  return categoryIds.map((categoryId) => ({ skills: { some: { categoryId } } }));
}
