import { prisma } from "../src/config/prisma.js";

export const TEST_EMAIL_DOMAIN = "test.prontogo.invalid";

let counter = 0;
export function uniqueEmail(prefix = "user") {
  counter += 1;
  return `${prefix}.${Date.now()}.${counter}.${Math.floor(Math.random() * 1e6)}@${TEST_EMAIL_DOMAIN}`;
}

export function uniquePhone() {
  // 0399xxxxxxx range reserved for tests.
  return `0399${String(Math.floor(Math.random() * 1e7)).padStart(7, "0")}`;
}

// Deletes every test user (cascades to profiles and addresses). Phone-only test users use the 0399 range.
// Order matters (onDelete: Restrict): jobs first, then requests (cascades offers and worker reservations, which
// block worker deletion), then workers (which block provider deletion), then users.
// Background work started by the last requests of a test (notifications, broadcasts) can still be
// writing for these users, which occasionally deadlocks with the delete; retry a few times.
export async function cleanupTestUsers() {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await deleteTestUsers();
    } catch (error) {
      if (attempt >= 4 || !String(error?.message).includes("deadlock detected")) throw error;
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
  }
}

async function deleteTestUsers() {
  const where = { OR: [{ email: { endsWith: `@${TEST_EMAIL_DOMAIN}` } }, { phone: { startsWith: "+92399" } }] };
  await prisma.job.deleteMany({ where: { OR: [{ customer: where }, { provider: { user: where } }] } });
  await prisma.serviceRequest.deleteMany({ where: { customer: where } });
  await prisma.worker.deleteMany({ where: { OR: [{ user: where }, { provider: { user: where } }] } });
  await prisma.user.deleteMany({ where });
}
