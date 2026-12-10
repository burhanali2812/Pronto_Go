import { prisma } from "../config/prisma.js";

export function listAddressesByUser(userId) {
  return prisma.address.findMany({
    where: { userId },
    orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
  });
}

export function countAddressesByUser(userId) {
  return prisma.address.count({ where: { userId } });
}

export function findAddressForUser(id, userId) {
  return prisma.address.findFirst({ where: { id, userId } });
}

// Clearing the old default and writing the new row happen in one transaction,
// so the one-default-per-user index is never violated.
export function createAddress(userId, data, makeDefault) {
  return prisma.$transaction(async (tx) => {
    if (makeDefault) await tx.address.updateMany({ where: { userId, isDefault: true }, data: { isDefault: false } });
    return tx.address.create({ data: { ...data, userId, isDefault: makeDefault } });
  });
}

export function updateAddress(id, userId, data) {
  return prisma.$transaction(async (tx) => {
    if (data.isDefault === true) {
      await tx.address.updateMany({ where: { userId, isDefault: true, NOT: { id } }, data: { isDefault: false } });
    }
    return tx.address.update({ where: { id }, data });
  });
}

// If the default address is deleted, the oldest remaining address becomes default.
export function deleteAddress(id, userId) {
  return prisma.$transaction(async (tx) => {
    const deleted = await tx.address.delete({ where: { id } });
    if (deleted.isDefault) {
      const next = await tx.address.findFirst({ where: { userId }, orderBy: { createdAt: "asc" } });
      if (next) await tx.address.update({ where: { id: next.id }, data: { isDefault: true } });
    }
    return deleted;
  });
}
