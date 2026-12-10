import { findUserByEmail, findUserById, findUserByPhone, updateUser } from "../repositories/user.repository.js";
import { findProviderByUserId } from "../repositories/provider.repository.js";
import { findWorkerByUserId } from "../repositories/worker.repository.js";
import { hashPassword, verifyPassword } from "../utils/password.js";
import { httpError } from "../utils/httpError.js";
import { toProviderProfile, toPublicUser } from "../utils/serializers.js";

// Current user plus the role-specific profile the frontend needs.
export async function getCurrentUser(userId) {
  const user = await findUserById(userId);
  if (!user) throw httpError(404, "User not found");

  const result = { user: toPublicUser(user) };
  if (user.role === "PROVIDER") result.provider = toProviderProfile(await findProviderByUserId(userId));
  if (user.role === "WORKER") {
    const worker = await findWorkerByUserId(userId);
    result.worker = worker
      ? {
          id: worker.id,
          status: worker.status,
          isActive: worker.isActive,
          provider: worker.provider,
          skills: worker.skills.map((s) => s.category),
        }
      : null;
  }
  return result;
}

export async function updateCurrentUser(userId, changes) {
  const user = await findUserById(userId);
  if (!user) throw httpError(404, "User not found");

  if (changes.email && changes.email !== user.email) {
    const other = await findUserByEmail(changes.email);
    if (other) throw httpError(409, "An account with this email already exists");
  }
  if (changes.phone && changes.phone !== user.phone) {
    const other = await findUserByPhone(changes.phone);
    if (other) throw httpError(409, "An account with this phone number already exists");
  }

  return toPublicUser(await updateUser(userId, changes));
}

export async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await findUserById(userId);
  if (!user) throw httpError(404, "User not found");
  if (!(await verifyPassword(currentPassword, user.passwordHash))) {
    throw httpError(400, "Current password is incorrect", [{ field: "currentPassword", message: "Current password is incorrect" }]);
  }
  await updateUser(userId, { passwordHash: await hashPassword(newPassword) });
}
