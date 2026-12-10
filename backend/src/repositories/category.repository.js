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
