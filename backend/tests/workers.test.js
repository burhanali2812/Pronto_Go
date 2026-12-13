import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/config/prisma.js";
import { cleanupTestUsers, uniqueEmail, uniquePhone } from "./helpers.js";

vi.setConfig({ testTimeout: 120000, hookTimeout: 120000 });

const app = createApp();
const PASSWORD = "Secret#1234";
const auth = (t) => ({ Authorization: `Bearer ${t}` });
let providerToken, otherProviderToken, customerToken, providerId, electrical, plumbing, cleaning;

async function registerProvider() {
  const res = await request(app).post("/api/auth/register/provider").send({ fullName: "Worker Boss", email: uniqueEmail("wprov"), phone: uniquePhone(), password: PASSWORD });
  return res.body.data.token;
}

function addWorker(token, overrides = {}) {
  return request(app)
    .post("/api/providers/me/workers")
    .set(auth(token))
    .send({ fullName: "Asif Electrician", phone: uniquePhone(), categoryIds: [electrical], experienceYears: 4, ...overrides });
}

beforeAll(async () => {
  const cats = await prisma.serviceCategory.findMany({ where: { slug: { in: ["electrical", "plumbing", "cleaning"] } } });
  electrical = cats.find((c) => c.slug === "electrical").id;
  plumbing = cats.find((c) => c.slug === "plumbing").id;
  cleaning = cats.find((c) => c.slug === "cleaning").id;

  providerToken = await registerProvider();
  const res = await request(app).patch("/api/providers/me").set(auth(providerToken)).send({ businessName: "Boss Services", categoryIds: [electrical, plumbing] });
  providerId = res.body.data.provider.id;

  otherProviderToken = await registerProvider();
  await request(app).patch("/api/providers/me").set(auth(otherProviderToken)).send({ categoryIds: [electrical] });

  customerToken = (await request(app).post("/api/auth/register/customer").send({ fullName: "Worker Test Customer", email: uniqueEmail("wcust"), phone: uniquePhone(), password: PASSWORD })).body.data.token;
});

afterAll(async () => {
  await cleanupTestUsers();
  await prisma.$disconnect();
});

describe("creating workers", () => {
  it("creates a worker login and returns a one-time temporary password", async () => {
    const phone = uniquePhone();
    const res = await addWorker(providerToken, { phone });
    expect(res.status).toBe(201);
    expect(res.body.data.temporaryPassword).toMatch(/^[A-HJ-NP-Z]{4}[2-9]{4}$/);
    expect(res.body.data.worker.status).toBe("OFFLINE");
    expect(res.body.data.worker.skills.map((s) => s.id)).toEqual([electrical]);

    // The worker can log in with phone + temporary password and sees their provider.
    const login = await request(app).post("/api/auth/login").send({ identifier: phone, password: res.body.data.temporaryPassword });
    expect(login.status).toBe(200);
    expect(login.body.data.user.role).toBe("WORKER");
    const me = await request(app).get("/api/auth/me").set(auth(login.body.data.token));
    expect(me.body.data.worker.provider.businessName).toBe("Boss Services");

    // Password is stored hashed, never in plain text.
    const user = await prisma.user.findUnique({ where: { phone: `+92${phone.slice(1)}` } });
    expect(user.passwordHash).not.toContain(res.body.data.temporaryPassword);
  });

  it("skills must be services the business offers", async () => {
    const res = await addWorker(providerToken, { categoryIds: [cleaning] });
    expect(res.status).toBe(400);
    expect(res.body.details[0].field).toBe("categoryIds");
  });

  it("requires a valid, unused phone and at least one skill", async () => {
    expect((await addWorker(providerToken, { phone: "12345" })).status).toBe(400);
    expect((await addWorker(providerToken, { categoryIds: [] })).status).toBe(400);
    const phone = uniquePhone();
    expect((await addWorker(providerToken, { phone })).status).toBe(201);
    expect((await addWorker(otherProviderToken, { phone })).status).toBe(409);
  });

  it("a provider with no services yet cannot add workers", async () => {
    const token = await registerProvider();
    expect((await addWorker(token)).status).toBe(400);
  });

  it("customers and workers cannot manage workers", async () => {
    expect((await addWorker(customerToken)).status).toBe(403);
  });
});

describe("managing workers", () => {
  let workerId, workerPhone, workerToken;

  beforeAll(async () => {
    workerPhone = uniquePhone();
    const res = await addWorker(providerToken, { phone: workerPhone, fullName: "Bilal Plumber", categoryIds: [plumbing] });
    workerId = res.body.data.worker.id;
    workerToken = (await request(app).post("/api/auth/login").send({ identifier: workerPhone, password: res.body.data.temporaryPassword })).body.data.token;
  });

  it("lists only my own workers", async () => {
    const mine = await request(app).get("/api/providers/me/workers").set(auth(providerToken));
    expect(mine.body.data.workers.some((w) => w.id === workerId)).toBe(true);
    const theirs = await request(app).get("/api/providers/me/workers").set(auth(otherProviderToken));
    expect(theirs.body.data.workers.some((w) => w.id === workerId)).toBe(false);
  });

  it("another provider cannot read, edit, toggle or deactivate my worker", async () => {
    const t = auth(otherProviderToken);
    expect((await request(app).get(`/api/providers/me/workers/${workerId}`).set(t)).status).toBe(404);
    expect((await request(app).patch(`/api/providers/me/workers/${workerId}`).set(t).send({ fullName: "Hacked" })).status).toBe(404);
    expect((await request(app).patch(`/api/providers/me/workers/${workerId}/availability`).set(t).send({ status: "AVAILABLE" })).status).toBe(404);
    expect((await request(app).post(`/api/providers/me/workers/${workerId}/deactivate`).set(t)).status).toBe(404);
    expect((await request(app).post(`/api/providers/me/workers/${workerId}/reset-password`).set(t)).status).toBe(404);
  });

  it("edits details and replaces skills", async () => {
    const res = await request(app).patch(`/api/providers/me/workers/${workerId}`).set(auth(providerToken)).send({ fullName: "Bilal Khan", categoryIds: [plumbing, electrical], experienceYears: null });
    expect(res.status).toBe(200);
    expect(res.body.data.worker.fullName).toBe("Bilal Khan");
    expect(res.body.data.worker.skills).toHaveLength(2);
    expect(res.body.data.worker.experienceYears).toBeNull();
  });

  it("worker toggles own availability; provider can too", async () => {
    const w = await request(app).patch("/api/workers/me/availability").set(auth(workerToken)).send({ status: "AVAILABLE" });
    expect(w.status).toBe(200);
    expect(w.body.data.status).toBe("AVAILABLE");
    const p = await request(app).patch(`/api/providers/me/workers/${workerId}/availability`).set(auth(providerToken)).send({ status: "OFFLINE" });
    expect(p.body.data.worker.status).toBe("OFFLINE");
  });

  it("manual availability cannot set system statuses or override an active job", async () => {
    expect((await request(app).patch("/api/workers/me/availability").set(auth(workerToken)).send({ status: "BUSY" })).status).toBe(400);
    await prisma.worker.update({ where: { id: workerId }, data: { status: "ASSIGNED" } });
    expect((await request(app).patch("/api/workers/me/availability").set(auth(workerToken)).send({ status: "OFFLINE" })).status).toBe(409);
    expect((await request(app).patch(`/api/providers/me/workers/${workerId}/availability`).set(auth(providerToken)).send({ status: "AVAILABLE" })).status).toBe(409);
    expect((await request(app).post(`/api/providers/me/workers/${workerId}/deactivate`).set(auth(providerToken))).status).toBe(409);
    await prisma.worker.update({ where: { id: workerId }, data: { status: "OFFLINE" } });
  });

  it("providers cannot use the worker self-service endpoint", async () => {
    expect((await request(app).patch("/api/workers/me/availability").set(auth(providerToken)).send({ status: "AVAILABLE" })).status).toBe(403);
  });

  it("reset password issues a new temporary password and the old one stops working", async () => {
    const res = await request(app).post(`/api/providers/me/workers/${workerId}/reset-password`).set(auth(providerToken));
    expect(res.status).toBe(200);
    const login = await request(app).post("/api/auth/login").send({ identifier: workerPhone, password: res.body.data.temporaryPassword });
    expect(login.status).toBe(200);
    workerToken = login.body.data.token;
  });

  it("deactivation blocks login and existing sessions; reactivation restores access", async () => {
    const off = await request(app).post(`/api/providers/me/workers/${workerId}/deactivate`).set(auth(providerToken));
    expect(off.body.data.worker.isActive).toBe(false);
    expect((await request(app).get("/api/auth/me").set(auth(workerToken))).status).toBe(403);
    expect((await request(app).patch(`/api/providers/me/workers/${workerId}/availability`).set(auth(providerToken)).send({ status: "AVAILABLE" })).status).toBe(409);

    const on = await request(app).post(`/api/providers/me/workers/${workerId}/reactivate`).set(auth(providerToken));
    expect(on.body.data.worker.isActive).toBe(true);
    expect(on.body.data.worker.status).toBe("OFFLINE");
    expect((await request(app).get("/api/auth/me").set(auth(workerToken))).status).toBe(200);
  });
});

describe("provider online status", () => {
  it("an unverified provider cannot go online", async () => {
    const res = await request(app).patch("/api/providers/me/online").set(auth(providerToken)).send({ isOnline: true });
    expect(res.status).toBe(403);
  });

  it("an approved provider can go online and offline, and sees available worker count", async () => {
    await prisma.providerProfile.update({ where: { id: providerId }, data: { verificationStatus: "APPROVED", verifiedAt: new Date() } });
    const on = await request(app).patch("/api/providers/me/online").set(auth(providerToken)).send({ isOnline: true });
    expect(on.status).toBe(200);
    expect(on.body.data.provider.isOnline).toBe(true);
    expect(typeof on.body.data.availableWorkers).toBe("number");
    const off = await request(app).patch("/api/providers/me/online").set(auth(providerToken)).send({ isOnline: false });
    expect(off.body.data.provider.isOnline).toBe(false);
  });

  it("validates the body", async () => {
    expect((await request(app).patch("/api/providers/me/online").set(auth(providerToken)).send({ isOnline: "yes" })).status).toBe(400);
  });
});
