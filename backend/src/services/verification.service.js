// Admin review of provider verification.
import { findProviderById, listProvidersByStatus, transitionVerification } from "../repositories/provider.repository.js";
import { httpError } from "../utils/httpError.js";
import { toAdminProviderDetail } from "../utils/serializers.js";
import { getStanding } from "./penalty.service.js";

export async function listProviders({ status, page, pageSize }) {
  const { items, total } = await listProvidersByStatus(status, { skip: (page - 1) * pageSize, take: pageSize });
  return { items, page, pageSize, total };
}

export async function getProviderForAdmin(id) {
  const profile = await findProviderById(id);
  if (!profile) throw httpError(404, "Provider not found");
  return { ...toAdminProviderDetail(profile), standing: await getStanding(id) };
}

export async function approveProvider(id, adminId) {
  const profile = await findProviderById(id);
  if (!profile) throw httpError(404, "Provider not found");
  if (!profile.submittedAt) throw httpError(400, "This provider has not submitted verification yet");

  const ok = await transitionVerification(id, ["PENDING", "REJECTED"], {
    verificationStatus: "APPROVED",
    verifiedAt: new Date(),
    verifiedById: adminId,
    autoApproved: false,
    verificationNote: null,
  });
  if (!ok) throw httpError(409, "This provider cannot be approved from its current status");
  return getProviderForAdmin(id);
}

// Also used to revoke an approved (including auto-approved) provider.
export async function rejectProvider(id, adminId, reason) {
  const profile = await findProviderById(id);
  if (!profile) throw httpError(404, "Provider not found");

  const ok = await transitionVerification(id, ["PENDING", "APPROVED"], {
    verificationStatus: "REJECTED",
    verificationNote: reason,
    verifiedAt: null,
    verifiedById: adminId,
    autoApproved: false,
    isOnline: false,
  });
  if (!ok) throw httpError(409, "This provider cannot be rejected from its current status");
  return getProviderForAdmin(id);
}
