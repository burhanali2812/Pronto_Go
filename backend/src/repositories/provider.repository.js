import { prisma } from "../config/prisma.js";

export function findProviderByUserId(userId) {
  return prisma.providerProfile.findUnique({ where: { userId } });
}

export function updateProviderByUserId(userId, data) {
  return prisma.providerProfile.update({ where: { userId }, data });
}
