import { findProviderByUserId, updateProviderByUserId } from "../repositories/provider.repository.js";
import { httpError } from "../utils/httpError.js";
import { toProviderProfile } from "../utils/serializers.js";

export async function getMyProviderProfile(userId) {
  const profile = await findProviderByUserId(userId);
  if (!profile) throw httpError(404, "Provider profile not found");
  return toProviderProfile(profile);
}

export async function updateMyProviderProfile(userId, changes) {
  await getMyProviderProfile(userId);
  return toProviderProfile(await updateProviderByUserId(userId, changes));
}
