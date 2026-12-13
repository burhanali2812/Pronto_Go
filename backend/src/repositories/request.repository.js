import { prisma } from "../config/prisma.js";
import { servicesSelect } from "../utils/requestServices.js";

const requestInclude = {
  category: { select: { id: true, name: true, slug: true, icon: true } },
  service: { select: { id: true, name: true } },
  categories: servicesSelect,
  images: { orderBy: { sortOrder: "asc" }, select: { id: true, sortOrder: true, width: true, height: true } },
};

export function findActiveCategory(categoryId) {
  return prisma.serviceCategory.findFirst({ where: { id: categoryId, isActive: true }, select: { id: true } });
}

export function findActiveServiceInCategory(serviceId, categoryId) {
  return prisma.service.findFirst({ where: { id: serviceId, categoryId, isActive: true }, select: { id: true } });
}

// Every request that is not finished holds one of the customer's slots: searching, no response yet,
// or accepted with a job in progress (decision 2026-12-13).
export function countOpenRequests(customerId) {
  // Expired requests (NO_RESPONSE) are in Past and do not count (decision 2026-12-13).
  return prisma.serviceRequest.count({ where: { customerId, status: { notIn: ["COMPLETED", "CANCELLED", "NO_RESPONSE"] } } });
}

// Creates the request and attaches the customer's own unattached images atomically.
export function createRequestWithImages(data, imageIds, address) {
  return prisma.$transaction(async (tx) => {
    const request = await tx.serviceRequest.create({ data });
    for (const [index, id] of imageIds.entries()) {
      const attached = await tx.requestImage.updateMany({
        where: { id, uploadedById: data.customerId, requestId: null },
        data: { requestId: request.id, sortOrder: index },
      });
      if (attached.count !== 1) {
        const error = new Error("IMAGE_NOT_AVAILABLE");
        error.code = "IMAGE_NOT_AVAILABLE";
        throw error;
      }
    }
    if (address) {
      const hasDefault = await tx.address.count({ where: { userId: data.customerId, isDefault: true } });
      await tx.address.create({ data: { ...address, userId: data.customerId, isDefault: hasDefault === 0 } });
    }
    return tx.serviceRequest.findUnique({ where: { id: request.id }, include: requestInclude });
  });
}

export function listCustomerRequests(customerId, take = 20) {
  return prisma.serviceRequest.findMany({
    where: { customerId },
    orderBy: { createdAt: "desc" },
    take,
    include: requestInclude,
  });
}

export function findCustomerRequest(id, customerId) {
  return prisma.serviceRequest.findFirst({ where: { id, customerId }, include: requestInclude });
}

// Before an offer is accepted (searching, or expired with no response).
export const CUSTOMER_CANCELLABLE_REQUEST_STATUSES = ["SUBMITTED", "SEARCHING", "NO_RESPONSE"];

export async function cancelCustomerRequest(id, customerId) {
  const result = await prisma.serviceRequest.updateMany({
    where: { id, customerId, status: { in: CUSTOMER_CANCELLABLE_REQUEST_STATUSES } },
    data: { status: "CANCELLED", searchEndsAt: null },
  });
  return result.count === 1;
}

export function findStaleSubmittedRequests(olderThan, take = 20) {
  return prisma.serviceRequest.findMany({ where: { status: "SUBMITTED", createdAt: { lt: olderThan } }, take });
}

// ---- images ----
export function countPendingImages(userId) {
  return prisma.requestImage.count({ where: { uploadedById: userId, requestId: null } });
}

export function createPendingImage(userId, stored) {
  return prisma.requestImage.create({
    data: {
      uploadedById: userId,
      publicId: stored.publicId,
      version: stored.version,
      format: stored.format,
      deliveryType: stored.deliveryType,
      bytes: stored.bytes,
      width: stored.width,
      height: stored.height,
    },
  });
}

export function findImageById(id) {
  return prisma.requestImage.findUnique({ where: { id }, include: { request: { select: { customerId: true } } } });
}

export function deleteImageRow(id) {
  return prisma.requestImage.delete({ where: { id } });
}

export function findOrphanImages(olderThan, take = 100) {
  return prisma.requestImage.findMany({ where: { requestId: null, createdAt: { lt: olderThan } }, take });
}
