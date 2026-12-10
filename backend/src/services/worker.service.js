import {
  createWorkerWithUser,
  deactivateWorker,
  findProviderWorker,
  findWorkerByUserId,
  listWorkersByProvider,
  reactivateWorker,
  setManualAvailability,
  setWorkerPassword,
  updateWorkerDetails,
} from "../repositories/worker.repository.js";
import { findProviderByUserId } from "../repositories/provider.repository.js";
import { findUserByPhone } from "../repositories/user.repository.js";
import { hashPassword } from "../utils/password.js";
import { generateTemporaryPassword } from "../utils/tempPassword.js";
import { httpError } from "../utils/httpError.js";

export function toWorker(w) {
  return {
    id: w.id,
    fullName: w.user.fullName,
    phone: w.user.phone,
    status: w.status,
    isActive: w.isActive,
    experienceYears: w.experienceYears,
    skills: w.skills.map((s) => s.category),
    lastLoginAt: w.user.lastLoginAt,
    createdAt: w.createdAt,
  };
}

async function loadProvider(userId) {
  const provider = await findProviderByUserId(userId);
  if (!provider) throw httpError(404, "Provider profile not found");
  return provider;
}

async function loadOwnWorker(provider, workerId) {
  const worker = await findProviderWorker(provider.id, workerId);
  if (!worker) throw httpError(404, "Worker not found");
  return worker;
}

// Skills must be categories the business itself offers.
function assertSkillsAllowed(provider, categoryIds) {
  const offered = new Set(provider.categories.map((c) => c.categoryId));
  if (offered.size === 0) throw httpError(400, "Add the services your business offers before adding workers");
  if (!categoryIds.every((id) => offered.has(id))) {
    throw httpError(400, "Skills must be services your business offers", [
      { field: "categoryIds", message: "Choose from the services your business offers" },
    ]);
  }
  return [...new Set(categoryIds)];
}

async function assertPhoneFree(phone, exceptUserId) {
  const existing = await findUserByPhone(phone);
  if (existing && existing.id !== exceptUserId) {
    throw httpError(409, "This phone number is already used by another account", [
      { field: "phone", message: "This phone number is already used by another account" },
    ]);
  }
}

export async function listMyWorkers(userId) {
  const provider = await loadProvider(userId);
  return (await listWorkersByProvider(provider.id)).map(toWorker);
}

export async function getMyWorker(userId, workerId) {
  return toWorker(await loadOwnWorker(await loadProvider(userId), workerId));
}

// Returns the temporary password once; it is never stored in plain text.
export async function addWorker(userId, { fullName, phone, categoryIds, experienceYears }) {
  const provider = await loadProvider(userId);
  const skills = assertSkillsAllowed(provider, categoryIds);
  await assertPhoneFree(phone);

  const temporaryPassword = generateTemporaryPassword();
  const worker = await createWorkerWithUser({
    providerId: provider.id,
    fullName,
    phone,
    experienceYears: experienceYears ?? null,
    categoryIds: skills,
    passwordHash: await hashPassword(temporaryPassword),
  });
  return { worker: toWorker(worker), temporaryPassword };
}

export async function editWorker(userId, workerId, changes) {
  const provider = await loadProvider(userId);
  const worker = await loadOwnWorker(provider, workerId);
  if (changes.categoryIds) changes.categoryIds = assertSkillsAllowed(provider, changes.categoryIds);
  if (changes.phone && changes.phone !== worker.user.phone) await assertPhoneFree(changes.phone, worker.userId);
  return toWorker(await updateWorkerDetails(worker.id, changes));
}

export async function setWorkerAvailabilityByProvider(userId, workerId, status) {
  const provider = await loadProvider(userId);
  const worker = await loadOwnWorker(provider, workerId);
  if (!(await setManualAvailability(worker.id, status))) {
    throw httpError(409, worker.isActive ? "This worker is on a job and their status cannot be changed now" : "This worker is deactivated");
  }
  return toWorker(await loadOwnWorker(provider, workerId));
}

export async function deactivateMyWorker(userId, workerId) {
  const provider = await loadProvider(userId);
  const worker = await loadOwnWorker(provider, workerId);
  if (!worker.isActive) throw httpError(409, "This worker is already deactivated");
  if (!(await deactivateWorker(worker.id, worker.userId))) {
    throw httpError(409, "This worker is on a job. Deactivate them after the job is finished.");
  }
  return toWorker(await loadOwnWorker(provider, workerId));
}

export async function reactivateMyWorker(userId, workerId) {
  const provider = await loadProvider(userId);
  const worker = await loadOwnWorker(provider, workerId);
  if (worker.isActive) throw httpError(409, "This worker is already active");
  await reactivateWorker(worker.id, worker.userId);
  return toWorker(await loadOwnWorker(provider, workerId));
}

export async function resetWorkerPassword(userId, workerId) {
  const provider = await loadProvider(userId);
  const worker = await loadOwnWorker(provider, workerId);
  const temporaryPassword = generateTemporaryPassword();
  await setWorkerPassword(worker.userId, await hashPassword(temporaryPassword));
  return { temporaryPassword };
}

// Worker's own "I'm available / I'm off" switch.
export async function setMyAvailability(workerUserId, status) {
  const worker = await findWorkerByUserId(workerUserId);
  if (!worker) throw httpError(404, "Worker profile not found");
  if (!(await setManualAvailability(worker.id, status))) {
    throw httpError(409, "You are on a job right now. Your status will update when the job is finished.");
  }
  const updated = await findWorkerByUserId(workerUserId);
  return { status: updated.status };
}
