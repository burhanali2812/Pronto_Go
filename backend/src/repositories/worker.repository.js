import { prisma } from "../config/prisma.js";

export function findWorkerByUserId(userId) {
  return prisma.worker.findUnique({
    where: { userId },
    include: {
      provider: { select: { id: true, businessName: true } },
      skills: { include: { category: { select: { id: true, name: true, slug: true } } } },
    },
  });
}
