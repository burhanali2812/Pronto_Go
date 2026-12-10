import { prisma } from "../config/prisma.js";

const workerInclude = {
  user: { select: { id: true, fullName: true, phone: true, email: true, status: true, lastLoginAt: true } },
  skills: { include: { category: { select: { id: true, name: true, slug: true, icon: true } } } },
};

export function findWorkerByUserId(userId) {
  return prisma.worker.findUnique({
    where: { userId },
    include: {
      provider: { select: { id: true, businessName: true } },
      skills: { include: { category: { select: { id: true, name: true, slug: true } } } },
    },
  });
}

export function listWorkersByProvider(providerId) {
  return prisma.worker.findMany({
    where: { providerId },
    include: workerInclude,
    orderBy: [{ isActive: "desc" }, { createdAt: "asc" }],
  });
}

// Scoped by provider so one provider can never load another provider's worker.
export function findProviderWorker(providerId, workerId) {
  return prisma.worker.findFirst({ where: { id: workerId, providerId }, include: workerInclude });
}

// User account + worker + skills are created in one write.
export function createWorkerWithUser({ providerId, fullName, phone, passwordHash, experienceYears, categoryIds }) {
  return prisma.worker.create({
    data: {
      provider: { connect: { id: providerId } },
      experienceYears,
      status: "OFFLINE",
      user: { create: { role: "WORKER", fullName, phone, passwordHash } },
      skills: { create: categoryIds.map((categoryId) => ({ categoryId })) },
    },
    include: workerInclude,
  });
}

export function updateWorkerDetails(workerId, { fullName, phone, experienceYears, categoryIds }) {
  return prisma.$transaction(async (tx) => {
    const worker = await tx.worker.update({
      where: { id: workerId },
      data: {
        ...(experienceYears !== undefined && { experienceYears }),
        ...((fullName !== undefined || phone !== undefined) && {
          user: { update: { ...(fullName !== undefined && { fullName }), ...(phone !== undefined && { phone }) } },
        }),
      },
    });
    if (categoryIds) {
      await tx.workerSkill.deleteMany({ where: { workerId } });
      await tx.workerSkill.createMany({ data: categoryIds.map((categoryId) => ({ workerId, categoryId })) });
    }
    return tx.worker.findUnique({ where: { id: worker.id }, include: workerInclude });
  });
}

// Manual availability only moves between AVAILABLE and OFFLINE, and only from those states.
// RESERVED / ASSIGNED / BUSY are owned by the marketplace workflow (later phases).
export async function setManualAvailability(workerId, status) {
  const result = await prisma.worker.updateMany({
    where: { id: workerId, isActive: true, status: { in: ["AVAILABLE", "OFFLINE"] } },
    data: { status },
  });
  return result.count === 1;
}

// Deactivation blocks login and removes the worker from availability, but keeps history.
export async function deactivateWorker(workerId, userId) {
  return prisma.$transaction(async (tx) => {
    const result = await tx.worker.updateMany({
      where: { id: workerId, isActive: true, status: { in: ["AVAILABLE", "OFFLINE"] } },
      data: { isActive: false, status: "OFFLINE" },
    });
    if (result.count !== 1) return false;
    await tx.user.update({ where: { id: userId }, data: { status: "SUSPENDED" } });
    return true;
  });
}

export function reactivateWorker(workerId, userId) {
  return prisma.$transaction([
    prisma.worker.update({ where: { id: workerId }, data: { isActive: true, status: "OFFLINE" } }),
    prisma.user.update({ where: { id: userId }, data: { status: "ACTIVE" } }),
  ]);
}

export function setWorkerPassword(userId, passwordHash) {
  return prisma.user.update({ where: { id: userId }, data: { passwordHash } });
}

export function countAvailableWorkers(providerId) {
  return prisma.worker.count({ where: { providerId, isActive: true, status: "AVAILABLE" } });
}
