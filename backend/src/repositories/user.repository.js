import { prisma } from "../config/prisma.js";

export function findUserById(id) {
  return prisma.user.findUnique({ where: { id } });
}

export function findUserByEmail(email) {
  return prisma.user.findUnique({ where: { email } });
}

export function findUserByPhone(phone) {
  return prisma.user.findUnique({ where: { phone } });
}

export function createCustomerUser(data) {
  return prisma.user.create({ data: { ...data, role: "CUSTOMER" } });
}

// User + provider profile are created together or not at all.
export function createProviderUser({ businessName, ...userData }) {
  return prisma.user.create({
    data: { ...userData, role: "PROVIDER", providerProfile: { create: { businessName } } },
    include: { providerProfile: true },
  });
}

export function updateUser(id, data) {
  return prisma.user.update({ where: { id }, data });
}

export function touchLastLogin(id) {
  return prisma.user.update({ where: { id }, data: { lastLoginAt: new Date() } });
}
