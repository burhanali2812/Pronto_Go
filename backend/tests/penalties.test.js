import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import request from "supertest";

vi.setConfig({ testTimeout: 180000, hookTimeout: 400000 });

vi.mock("../src/services/speech/groq.service.js", () => ({
  isConfigured: () => false,
  transcribeAudio: vi.fn(),
  rewriteInUrduScript: vi.fn(),
  describeInUrduAndRoman: vi.fn(),
}));

const { createApp } = await import("../src/app.js");
const { prisma } = await import("../src/config/prisma.js");
const { cleanupTestUsers, uniqueEmail, uniquePhone } = await import("./helpers.js");
const { hashPassword } = await import("../src/utils/password.js");

const app = createApp();
const PASSWORD = "Secret#1234";
const auth = (t) => ({ Authorization: `Bearer ${t}` });

const BASE = { latitude: 27.2, longitude: 69.8 }; // separate test area, away from real providers
const LOCATION = { addressLine: "House 3, Street 7, Main Bazaar", city: "Mithi", ...BASE };

let plumbing, passwordHash, customer, other, adminToken;
let savedSettings; // the live rules, restored after the tests
const P = {};

async function login(identifier) {
  const res = await request(app).post("/api/auth/login").send({ identifier, password: PASSWORD });
  if (res.status !== 200) throw new Error(`login failed: ${res.status}`);
  return res.body.data.token;
}

async function makeProvider(name, workerCount) {
  const email = uniqueEmail(`pp-${name.toLowerCase()}`);
  const user = await prisma.user.create({
    data: {
      role: "PROVIDER",
      fullName: `Provider ${name}`,
      email,
      passwordHash,
      providerProfile: {
        create: {
          businessName: `${name} Repairs`,
          city: "Mithi",
          latitude: BASE.latitude + 0.01,
          longitude: BASE.longitude,
          coverageRadiusKm: 10,
          verificationStatus: "APPROVED",
          isOnline: true,
          categories: { create: [{ categoryId: plumbing }] },
        },
      },
    },
    include: { providerProfile: true },
  });
  const workers = [];
  for (let n = 1; n <= workerCount; n += 1) {
    const wEmail = uniqueEmail(`pw-${name.toLowerCase()}${n}`);
    const w = await prisma.user.create({
      data: {
        role: "WORKER",
        fullName: `Worker ${name}${n}`,
        email: wEmail,
        passwordHash,
        worker: { create: { providerId: user.providerProfile.id, status: "AVAILABLE", skills: { create: [{ categoryId: plumbing }] } } },
      },
      include: { worker: true },
    });
    workers.push({ id: w.worker.id, token: await login(wEmail) });
  }
  P[name] = { token: await login(email), id: user.providerProfile.id, workers };
}

// Request → offer by the provider's worker → customer accepts. Returns { requestId, jobId }.
async function acceptedJob(name, workerIndex = 0, who = customer) {
  const created = await request(app)
    .post("/api/requests")
    .set(auth(who))
    .send({ categoryId: plumbing, serviceId: null, description: "Bathroom ka pipe leak ho raha hai", location: LOCATION, radiusKm: 5, responseWindowMinutes: 10, preferredTime: "ASAP", imageIds: [] });
  expect(created.status).toBe(201);
  const requestId = created.body.data.request.id;
  const base = `/api/providers/me/requests/${requestId}`;
  expect((await request(app).post(`${base}/reservation`).set(auth(P[name].token)).send({ workerId: P[name].workers[workerIndex].id })).status).toBe(201);
  const sent = await request(app).post(`${base}/offer`).set(auth(P[name].token)).send({ priceAmount: 1200, arrivalMinutes: 30, priceType: "FIXED" });
  expect(sent.status).toBe(201);
  const offerId = sent.body.data.request.offer.id;
  await prisma.providerOffer.update({ where: { id: offerId }, data: { expiresAt: new Date(Date.now() + 59000) } });
  const accepted = await request(app).post(`/api/requests/${requestId}/offers/${offerId}/accept`).set(auth(who));
  expect(accepted.status).toBe(200);
  return { requestId, jobId: accepted.body.data.request.job.id };
}

const workerCancel = (token, jobId, body) => request(app).post(`/api/workers/me/jobs/${jobId}/cancel`).set(auth(token)).send(body);
const providerCancel = (token, jobId, body) => request(app).post(`/api/providers/me/jobs/${jobId}/cancel`).set(auth(token)).send(body);
const setRules = (body, token = adminToken) => request(app).put("/api/admin/penalty-settings").set(auth(token)).send(body);
const goOnline = (name) => request(app).patch("/api/providers/me/online").set(auth(P[name].token)).send({ isOnline: true });
const myPenalties = async (name) => (await request(app).get("/api/providers/me/penalties").set(auth(P[name].token))).body.data;
const RULES = { cancellationFee: 300, repeatCount: 2, repeatWindowDays: 30, repeatFee: 1500, suspensionDays: 2, duesLimit: 1000 };

beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD);
  plumbing = (await prisma.serviceCategory.findUnique({ where: { slug: "plumbing" } })).id;
  savedSettings = await prisma.penaltySettings.findUnique({ where: { id: 1 } });
  customer = (await request(app).post("/api/auth/register/customer").send({ fullName: "Penalty Customer", email: uniqueEmail("pcust"), phone: uniquePhone(), password: PASSWORD })).body.data.token;
  other = (await request(app).post("/api/auth/register/customer").send({ fullName: "Other Customer", email: uniqueEmail("pother"), phone: uniquePhone(), password: PASSWORD })).body.data.token;
  const adminEmail = uniqueEmail("padmin");
  await prisma.user.create({ data: { role: "ADMIN", fullName: "Penalty Admin", email: adminEmail, passwordHash } });
  adminToken = await login(adminEmail);
  await makeProvider("Gamma", 2);
  await makeProvider("Delta", 1);
});

afterAll(async () => {
  // Put the live penalty rules back exactly as they were.
  if (savedSettings) {
    const { id, updatedAt, ...values } = savedSettings;
    await prisma.penaltySettings.update({ where: { id: 1 }, data: values });
  } else {
    await prisma.penaltySettings.deleteMany({ where: { id: 1 } });
  }
  await cleanupTestUsers();
  await prisma.$disconnect();
});

describe("penalty rules (admin)", () => {
  it("only admins can read and change the rules, and values are validated", async () => {
    expect((await request(app).get("/api/admin/penalty-settings").set(auth(P.Gamma.token))).status).toBe(403);
    expect((await setRules(RULES, P.Gamma.token)).status).toBe(403);
    expect((await setRules({ ...RULES, cancellationFee: -5 })).status).toBe(400);
    expect((await setRules({ ...RULES, repeatWindowDays: 0 })).status).toBe(400);
    expect((await setRules({ ...RULES, extra: 1 })).status).toBe(400);
    const saved = await setRules(RULES);
    expect(saved.status).toBe(200);
    expect(saved.body.data.settings).toMatchObject(RULES);
    expect((await request(app).get("/api/admin/penalty-settings").set(auth(adminToken))).body.data.settings).toMatchObject(RULES);
  });
});

describe("cancelling an accepted job", () => {
  let first;

  beforeAll(async () => {
    first = await acceptedJob("Gamma", 0);
  });

  it("validates the reason and who may cancel", async () => {
    const W = P.Gamma.workers[0];
    expect((await workerCancel(W.token, first.jobId, { reason: "BORED" })).status).toBe(400);
    expect((await workerCancel(W.token, first.jobId, { reason: "OTHER" })).status).toBe(400); // note required
    expect((await workerCancel(P.Gamma.workers[1].token, first.jobId, { reason: "WORKER_UNAVAILABLE" })).status).toBe(404);
    expect((await providerCancel(P.Delta.token, first.jobId, { reason: "WORKER_UNAVAILABLE" })).status).toBe(404);
    expect((await workerCancel(customer, first.jobId, { reason: "WORKER_UNAVAILABLE" })).status).toBe(403);
  });

  it("worker cancels: job cancelled, worker freed, request closed, customer told why, fee added", async () => {
    const W = P.Gamma.workers[0];
    const res = await workerCancel(W.token, first.jobId, { reason: "WORKER_UNAVAILABLE", note: "Bike broke down" });
    expect(res.status).toBe(200);
    expect(res.body.data.job.status).toBe("CANCELLED");
    expect(res.body.data.job.canCancel).toBe(false);
    expect((await prisma.worker.findUnique({ where: { id: W.id } })).status).toBe("AVAILABLE");

    const view = (await request(app).get(`/api/requests/${first.requestId}`).set(auth(customer))).body.data.request;
    expect(view.status).toBe("CANCELLED");
    expect(view.job.cancellation).toMatchObject({ reason: "WORKER_UNAVAILABLE", note: "Bike broke down", byRole: "WORKER" });

    const history = await prisma.jobStatusHistory.findMany({ where: { jobId: first.jobId }, orderBy: { createdAt: "asc" } });
    expect(history.at(-1)).toMatchObject({ fromStatus: "ASSIGNED", toStatus: "CANCELLED" });

    const mine = await myPenalties("Gamma");
    expect(mine.penalties).toHaveLength(1);
    expect(mine.penalties[0]).toMatchObject({ reason: "CANCELLATION", amount: 300, status: "UNPAID", automatic: true, jobId: first.jobId });
    expect(mine.standing).toMatchObject({ dues: 300, duesLimit: 1000, recentCancellations: 1, blocked: false });

    expect((await workerCancel(W.token, first.jobId, { reason: "WORKER_UNAVAILABLE" })).status).toBe(409); // already cancelled
  });

  it("cannot cancel once work has started", async () => {
    const job = await acceptedJob("Delta", 0);
    await prisma.job.update({ where: { id: job.jobId }, data: { status: "IN_PROGRESS" } });
    const res = await providerCancel(P.Delta.token, job.jobId, { reason: "NOT_OUR_SERVICE" });
    expect(res.status).toBe(409);
    expect(await prisma.penalty.count({ where: { providerId: P.Delta.id } })).toBe(0);
    await prisma.job.update({ where: { id: job.jobId }, data: { status: "PAID", paidAt: new Date() } });
    await prisma.serviceRequest.update({ where: { id: job.requestId }, data: { status: "COMPLETED" } });
    await prisma.worker.update({ where: { id: P.Delta.workers[0].id }, data: { status: "AVAILABLE" } });
  });

  it("reaching the repeat limit adds the extra fee, suspends the business and takes it offline", async () => {
    const second = await acceptedJob("Gamma", 1);
    const res = await providerCancel(P.Gamma.token, second.jobId, { reason: "CANNOT_REACH_CUSTOMER" });
    expect(res.status).toBe(200);
    expect(res.body.data.job.cancellation.byRole).toBe("PROVIDER");

    const mine = await myPenalties("Gamma");
    expect(mine.penalties.map((p) => p.reason).sort()).toEqual(["CANCELLATION", "CANCELLATION", "REPEATED_CANCELLATION"]);
    expect(mine.standing.dues).toBe(300 + 300 + 1500);
    expect(mine.standing.recentCancellations).toBe(2);
    expect(mine.standing.blocked).toBe(true);
    const suspendedUntil = new Date(mine.standing.suspendedUntil);
    expect(suspendedUntil.getTime()).toBeGreaterThan(Date.now() + 47 * 3600 * 1000);

    const profile = await prisma.providerProfile.findUnique({ where: { id: P.Gamma.id } });
    expect(profile.isOnline).toBe(false);
    const online = await goOnline("Gamma");
    expect(online.status).toBe(403);
    expect(online.body.message).toMatch(/suspended/i);
  });

  it("admin lifts the suspension; unpaid dues over the limit still block going online until settled", async () => {
    expect((await request(app).post(`/api/admin/providers/${P.Gamma.id}/lift-suspension`).set(auth(P.Gamma.token))).status).toBe(403);
    const lifted = await request(app).post(`/api/admin/providers/${P.Gamma.id}/lift-suspension`).set(auth(adminToken));
    expect(lifted.status).toBe(200);
    expect(lifted.body.data.standing.suspendedUntil).toBeNull();

    const blocked = await goOnline("Gamma");
    expect(blocked.status).toBe(403);
    expect(blocked.body.message).toMatch(/unpaid penalties/i);

    const unpaid = (await request(app).get(`/api/admin/penalties?status=UNPAID&providerId=${P.Gamma.id}`).set(auth(adminToken))).body.data.penalties;
    expect(unpaid).toHaveLength(3);
    const big = unpaid.find((p) => p.reason === "REPEATED_CANCELLATION");
    expect((await request(app).post(`/api/admin/penalties/${big.id}/waive`).set(auth(adminToken)).send({ note: "First time" })).status).toBe(200);
    expect((await request(app).post(`/api/admin/penalties/${big.id}/paid`).set(auth(adminToken)).send({})).status).toBe(409); // already settled
    const one = unpaid.find((p) => p.reason === "CANCELLATION");
    const paid = await request(app).post(`/api/admin/penalties/${one.id}/paid`).set(auth(adminToken)).send({});
    expect(paid.body.data.penalty).toMatchObject({ status: "PAID", resolvedBy: "Penalty Admin" });

    expect((await myPenalties("Gamma")).standing).toMatchObject({ dues: 300, blocked: false });
    expect((await goOnline("Gamma")).status).toBe(200);
  });
});

describe("manual penalties (admin)", () => {
  it("adds a misuse penalty that the business sees; over the limit it goes offline", async () => {
    const body = { reason: "MISUSE", amount: 2000, note: "Asked the customer to pay outside the app" };
    expect((await request(app).post(`/api/admin/providers/${P.Delta.id}/penalties`).set(auth(P.Delta.token)).send(body)).status).toBe(403);
    expect((await request(app).post(`/api/admin/providers/${P.Delta.id}/penalties`).set(auth(adminToken)).send({ ...body, reason: "CANCELLATION" })).status).toBe(400);
    expect((await request(app).post(`/api/admin/providers/${P.Delta.id}/penalties`).set(auth(adminToken)).send({ ...body, note: "x" })).status).toBe(400);
    const res = await request(app).post(`/api/admin/providers/${P.Delta.id}/penalties`).set(auth(adminToken)).send(body);
    expect(res.status).toBe(201);
    expect(res.body.data.penalty).toMatchObject({ reason: "MISUSE", amount: 2000, automatic: false, issuedBy: "Penalty Admin" });

    const mine = await myPenalties("Delta");
    expect(mine.penalties[0].note).toBe(body.note);
    expect(mine.standing.blocked).toBe(true);
    expect((await prisma.providerProfile.findUnique({ where: { id: P.Delta.id } })).isOnline).toBe(false);

    const detail = await request(app).get(`/api/admin/providers/${P.Delta.id}`).set(auth(adminToken));
    expect(detail.body.data.provider.standing).toMatchObject({ dues: 2000, blocked: true });
  });
});

describe("customer reports", () => {
  let job, reportId;

  beforeAll(async () => {
    await request(app).patch("/api/providers/me/online").set(auth(P.Delta.token)).send({ isOnline: false });
    await prisma.penalty.updateMany({ where: { providerId: P.Delta.id }, data: { status: "WAIVED" } });
    await prisma.providerProfile.update({ where: { id: P.Delta.id }, data: { isOnline: true } });
    job = await acceptedJob("Delta", 0);
  });

  it("the customer reports a problem once; others cannot", async () => {
    const view = async () => (await request(app).get(`/api/requests/${job.requestId}`).set(auth(customer))).body.data.request.job;
    expect((await view()).canReport).toBe(true);
    expect((await request(app).post(`/api/requests/${job.requestId}/report`).set(auth(customer)).send({ reason: "LATE" })).status).toBe(400);
    expect((await request(app).post(`/api/requests/${job.requestId}/report`).set(auth(customer)).send({ reason: "OTHER" })).status).toBe(400);
    expect((await request(app).post(`/api/requests/${job.requestId}/report`).set(auth(other)).send({ reason: "NO_SHOW" })).status).toBe(404);

    const res = await request(app).post(`/api/requests/${job.requestId}/report`).set(auth(customer)).send({ reason: "OVERCHARGING", note: "Asked for Rs 500 more" });
    expect(res.status).toBe(201);
    expect(res.body.data.report).toMatchObject({ reason: "OVERCHARGING", status: "OPEN" });
    reportId = res.body.data.report.id;
    expect((await request(app).post(`/api/requests/${job.requestId}/report`).set(auth(customer)).send({ reason: "NO_SHOW" })).status).toBe(409);

    const after = await view();
    expect(after.canReport).toBe(false);
    expect(after.report.status).toBe("OPEN");
  });

  it("the admin reviews it and can add a penalty while resolving", async () => {
    expect((await request(app).get("/api/admin/reports").set(auth(customer))).status).toBe(403);
    const open = (await request(app).get("/api/admin/reports?status=OPEN").set(auth(adminToken))).body.data.reports;
    const listed = open.find((r) => r.id === reportId);
    expect(listed).toMatchObject({ reason: "OVERCHARGING", provider: { id: P.Delta.id }, note: "Asked for Rs 500 more" });

    const close = (body) => request(app).post(`/api/admin/reports/${reportId}/close`).set(auth(adminToken)).send(body);
    expect((await close({ action: "DISMISS", note: "ok", penalty: { reason: "MISUSE", amount: 100 } })).status).toBe(400);
    const res = await close({ action: "RESOLVE", note: "Confirmed with the customer", penalty: { reason: "POLICY_VIOLATION", amount: 700 } });
    expect(res.status).toBe(200);
    expect(res.body.data.report.status).toBe("RESOLVED");
    expect(res.body.data.report.penalties).toEqual([expect.objectContaining({ amount: 700, reason: "POLICY_VIOLATION", status: "UNPAID" })]);
    expect((await close({ action: "DISMISS", note: "again" })).status).toBe(409);

    const penalty = await prisma.penalty.findFirst({ where: { reportId } });
    expect(penalty).toMatchObject({ providerId: P.Delta.id, jobId: job.jobId, amount: 700 });
    const customerSees = (await request(app).get(`/api/requests/${job.requestId}`).set(auth(customer))).body.data.request.job.report;
    expect(customerSees.status).toBe("RESOLVED");
  });
});

describe("customer cancels (until the worker sets off)", () => {
  let job;
  const customerCancel = (token, requestId, body) => request(app).post(`/api/requests/${requestId}/cancel`).set(auth(token)).send(body);
  const view = async (requestId) => (await request(app).get(`/api/requests/${requestId}`).set(auth(customer))).body.data.request;

  beforeAll(async () => {
    await makeProvider("Epsilon", 1);
    job = await acceptedJob("Epsilon", 0);
  });

  it("cancels an assigned job with an optional note; no penalty for the business", async () => {
    const before = await view(job.requestId);
    expect(before.canCancel).toBe(true);
    expect(before.job.canCancel).toBe(true);
    expect((await customerCancel(other, job.requestId, {})).status).toBe(404);
    expect((await customerCancel(customer, job.requestId, { note: "x".repeat(301) })).status).toBe(400);

    const res = await customerCancel(customer, job.requestId, { note: "Fixed it myself" });
    expect(res.status).toBe(200);
    const r = res.body.data.request;
    expect(r.status).toBe("CANCELLED");
    expect(r.canCancel).toBe(false);
    expect(r.job.cancellation).toMatchObject({ byRole: "CUSTOMER", note: "Fixed it myself", reason: null });
    expect((await prisma.worker.findUnique({ where: { id: P.Epsilon.workers[0].id } })).status).toBe("AVAILABLE");

    const mine = await myPenalties("Epsilon");
    expect(mine.penalties).toHaveLength(0);
    expect(mine.standing.recentCancellations).toBe(0); // customer cancellations do not count against the business

    const note = await prisma.notification.findFirst({ where: { entityId: job.jobId, title: "The customer cancelled a job" } });
    expect(note).not.toBeNull();
    expect((await customerCancel(customer, job.requestId, {})).status).toBe(409);
  });

  it("cannot cancel once the worker is on the way", async () => {
    const second = await acceptedJob("Epsilon", 0);
    await prisma.job.update({ where: { id: second.jobId }, data: { status: "ON_THE_WAY" } });
    const r = await view(second.requestId);
    expect(r.canCancel).toBe(false);
    const res = await customerCancel(customer, second.requestId, {});
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/on the way/);
    await prisma.job.update({ where: { id: second.jobId }, data: { status: "PAID", paidAt: new Date() } });
    await prisma.serviceRequest.update({ where: { id: second.requestId }, data: { status: "COMPLETED" } });
  });
});
