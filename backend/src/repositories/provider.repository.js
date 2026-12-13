import { Prisma } from "@prisma/client";
import { prisma } from "../config/prisma.js";

const providerInclude = {
  categories: { include: { category: { select: { id: true, name: true, slug: true, icon: true } } } },
  documents: true,
};

export function findProviderByUserId(userId) {
  return prisma.providerProfile.findUnique({ where: { userId }, include: providerInclude });
}

export function findProviderById(id) {
  return prisma.providerProfile.findUnique({
    where: { id },
    include: { ...providerInclude, user: { select: { id: true, fullName: true, email: true, phone: true, createdAt: true } } },
  });
}

export function findProviderByCnic(cnicNumber) {
  return prisma.providerProfile.findUnique({ where: { cnicNumber }, select: { id: true } });
}

// Updates profile fields and, when categoryIds is given, replaces the category set atomically.
export function updateProviderBusiness(userId, data, categoryIds) {
  return prisma.$transaction(async (tx) => {
    const profile = await tx.providerProfile.update({ where: { userId }, data });
    if (categoryIds) {
      await tx.providerCategory.deleteMany({ where: { providerId: profile.id } });
      await tx.providerCategory.createMany({ data: categoryIds.map((categoryId) => ({ providerId: profile.id, categoryId })) });
    }
    return tx.providerProfile.findUnique({ where: { id: profile.id }, include: providerInclude });
  });
}

export function findDocument(providerId, type) {
  return prisma.verificationDocument.findUnique({ where: { providerId_type: { providerId, type } } });
}

export function findDocumentById(id) {
  return prisma.verificationDocument.findUnique({
    where: { id },
    include: { provider: { select: { userId: true } } },
  });
}

export function upsertDocument(providerId, type, data) {
  return prisma.verificationDocument.upsert({
    where: { providerId_type: { providerId, type } },
    create: { providerId, type, ...data },
    update: data,
  });
}

// Conditional update: only succeeds if the status is still one of `fromStatuses` (prevents races).
export async function transitionVerification(providerId, fromStatuses, data) {
  const result = await prisma.providerProfile.updateMany({
    where: { id: providerId, verificationStatus: { in: fromStatuses } },
    data,
  });
  return result.count === 1;
}

export async function listProvidersByStatus(status, { skip, take }) {
  const where = status ? { verificationStatus: status } : {};
  const [items, total] = await prisma.$transaction([
    prisma.providerProfile.findMany({
      where,
      orderBy: [{ submittedAt: "desc" }, { createdAt: "desc" }],
      skip,
      take,
      select: {
        id: true,
        businessName: true,
        city: true,
        verificationStatus: true,
        autoApproved: true,
        verificationChecks: true,
        submittedAt: true,
        verifiedAt: true,
        createdAt: true,
        user: { select: { fullName: true, email: true, phone: true } },
      },
    }),
    prisma.providerProfile.count({ where }),
  ]);
  return { items, total };
}

// Only an APPROVED provider can go online; going offline is always allowed.
export async function setProviderOnline(userId, isOnline) {
  const result = await prisma.providerProfile.updateMany({
    where: { userId, ...(isOnline && { verificationStatus: "APPROVED" }) },
    data: { isOnline },
  });
  return result.count === 1;
}

export function setDescriptionLanguage(userId, descriptionLanguage) {
  return prisma.providerProfile.update({ where: { userId }, data: { descriptionLanguage } });
}

// ---- background document reading (decision 2026-12-13) ----
// A document with ocr_text NULL is still being read. The text is saved only if the same file is
// still there and unread (the provider may have replaced it meanwhile).
export async function saveDocumentText(id, publicId, { text, confidence }) {
  const result = await prisma.verificationDocument.updateMany({
    where: { id, publicId, ocrText: null },
    data: { ocrText: text, ocrConfidence: confidence },
  });
  return result.count === 1;
}

export function findUnreadDocuments() {
  return prisma.verificationDocument.findMany({ where: { ocrText: null }, orderBy: { updatedAt: "asc" } });
}

// Submitted while documents were still being read: PENDING with no checks yet.
const WAITING = { verificationStatus: "PENDING", submittedAt: { not: null }, verificationChecks: { equals: Prisma.DbNull } };

export async function startWaitingVerification(providerId, fromStatuses, data) {
  const result = await prisma.providerProfile.updateMany({
    where: { id: providerId, verificationStatus: { in: fromStatuses } },
    data: { ...data, verificationStatus: "PENDING", verificationChecks: Prisma.DbNull },
  });
  return result.count === 1;
}

// Saves the check result only if the submission is still waiting (only one caller wins).
export async function completeWaitingVerification(providerId, data) {
  const result = await prisma.providerProfile.updateMany({ where: { id: providerId, ...WAITING }, data });
  return result.count === 1;
}

export function findWaitingVerificationIds() {
  return prisma.providerProfile.findMany({ where: WAITING, select: { id: true } }).then((rows) => rows.map((r) => r.id));
}
