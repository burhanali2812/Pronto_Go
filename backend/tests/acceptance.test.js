import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import request from "supertest";

vi.setConfig({ testTimeout: 180000, hookTimeout: 300000 });

vi.mock("../src/services/storage/storage.service.js", () => ({
  storePrivateImage: vi.fn(),
  deleteStoredImage: vi.fn(async () => {}),
  fetchPrivateImage: vi.fn(),
}));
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

const BASE = { latitude: 34.0, longitude: 71.55 }; // separate test area
const north = (km) => ({ latitude: BASE.latitude + km / 111.32, longitude: BASE.longitude });
const LOCATION = { addressLine: "House 21, Street 3, University Town", city: "Peshawar", ...BASE };

let plumbing, passwordHash, customer, other, customerPhone;
const P = {};

async function login(identifier) {
  const res = await request(app).post("/api/auth/login").send({ identifier, password: PASSWORD });
  if (res.status !== 200) throw new Error(`login failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.data.token;
}

async function makeProvider(name, km) {
  const email = uniqueEmail(`ap-${name.toLowerCase()}`);
  const user = await prisma.user.create({
    data: {
      role: "PROVIDER",
      fullName: `Provider ${name}`,
      email,
      passwordHash,
      providerProfile: {
        create: {
          businessName: `${name} Plumbing`,
          businessPhone: "+923001112233",
          city: "Peshawar",
          ...north(km),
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
  for (const n of [1, 2]) {
    const w = await prisma.user.create({
      data: {
        role: "WORKER",
        fullName: `Worker ${name}${n}`,
        email: uniqueEmail(`aw-${name.toLowerCase()}${n}`),
        passwordHash,
        worker: { create: { providerId: user.providerProfile.id, status: "AVAILABLE", experienceYears: 3, skills: { create: [{ categoryId: plumbing }] } } },
      },
      include: { worker: true },
    });
    workers.push(w.worker.id);
  }
  P[name] = { token: await login(email), id: user.providerProfile.id, workers };
}

async function newRequest(token) {
  const res = await request(app)
    .post("/api/requests")
    .set(auth(token))
    .send({ categoryId: plumbing, serviceId: null, description: "Washroom ki flush tank leak kar rahi hai", location: LOCATION, radiusKm: 5, responseWindowMinutes: 10, preferredTime: "ASAP", imageIds: [] });
  return res.body.data.request.id;
}

async function makeOffer(name, requestId, workerIndex, priceAmount) {
  const base = `/api/providers/me/requests/${requestId}`;
  const r = await request(app).post(`${base}/reservation`).set(auth(P[name].token)).send({ workerId: P[name].workers[workerIndex] });
  expect(r.status).toBe(201);
  const o = await request(app).post(`${base}/offer`).set(auth(P[name].token)).send({ priceAmount, arrivalMinutes: 30, note: `${name} note` });
  expect(o.status).toBe(201);
  return o.body.data.request.offer.id;
}

const getRequest = (token, id) => request(app).get(`/api/requests/${id}`).set(auth(token));
const accept = (token, id, offerId) => request(app).post(`/api/requests/${id}/offers/${offerId}/accept`).set(auth(token));
const reject = (token, id, offerId) => request(app).post(`/api/requests/${id}/offers/${offerId}/reject`).set(auth(token));
// Remote DB latency (~1 s per query) means creating several offers can take longer than the real
// 59-second timer. Reset pending deadlines to "just sent" so tests check behaviour, not latency.
const freshDeadlines = (requestId) =>
  prisma.providerOffer.updateMany({ where: { requestId, status: "PENDING" }, data: { expiresAt: new Date(Date.now() + 59000) } });
const workerStatus = async (id) => (await prisma.worker.findUnique({ where: { id } })).status;

beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD);
  plumbing = (await prisma.serviceCategory.findUnique({ where: { slug: "plumbing" } })).id;
  customerPhone = uniquePhone();
  customer = (await request(app).post("/api/auth/register/customer").send({ fullName: "Accept Customer", email: uniqueEmail("acust"), phone: customerPhone, password: PASSWORD })).body.data.token;
  other = (await request(app).post("/api/auth/register/customer").send({ fullName: "Other Customer", email: uniqueEmail("aother"), phone: uniquePhone(), password: PASSWORD })).body.data.token;
  await makeProvider("Alpha", 1);
  await makeProvider("Beta", 2);
  await makeProvider("Gamma", 3);
});

afterAll(async () => {
  await cleanupTestUsers();
  await prisma.$disconnect();
});

describe("comparing, rejecting and accepting offers", () => {
  let requestId;
  const offers = {};

  beforeAll(async () => {
    requestId = await newRequest(customer);
    offers.Alpha = await makeOffer("Alpha", requestId, 0, 1500);
    offers.Beta = await makeOffer("Beta", requestId, 0, 1200);
    offers.Gamma = await makeOffer("Gamma", requestId, 0, 2000);
  });

  it("shows comparable offers without provider contact details", async () => {
    await freshDeadlines(requestId);
    const r = (await getRequest(customer, requestId)).body.data.request;
    expect(r.offers).toHaveLength(3);
    const beta = r.offers.find((o) => o.id === offers.Beta);
    expect(beta.provider.businessName).toBe("Beta Plumbing");
    expect(beta.provider.verified).toBe(true);
    expect(beta.priceAmount).toBe(1200);
    expect(beta.arrivalMinutes).toBe(30);
    expect(beta.worker.fullName).toBe("Worker Beta1");
    expect(beta.distanceKm).toBeGreaterThan(1.8);
    expect(beta.distanceKm).toBeLessThan(2.2);
    expect(new Date(beta.expiresAt).getTime()).toBeGreaterThan(Date.now());
    expect(JSON.stringify(r.offers)).not.toContain("+923001112233");
    expect(r.job).toBeNull();
    expect((await getRequest(other, requestId)).status).toBe(404);
  });

  it("rejects one offer, frees its worker and keeps the others", async () => {
    await freshDeadlines(requestId);
    const res = await reject(customer, requestId, offers.Gamma);
    expect(res.status).toBe(200);
    expect(res.body.data.request.offers.map((o) => o.id).sort()).toEqual([offers.Alpha, offers.Beta].sort());
    expect(res.body.data.request.status).toBe("SEARCHING");
    expect(await workerStatus(P.Gamma.workers[0])).toBe("AVAILABLE");
    expect((await prisma.providerOffer.findUnique({ where: { id: offers.Gamma } })).status).toBe("REJECTED");
    expect((await reject(customer, requestId, offers.Gamma)).status).toBe(409);
    // A declined provider cannot send another offer on this request.
    const again = await request(app).post(`/api/providers/me/requests/${requestId}/reservation`).set(auth(P.Gamma.token)).send({ workerId: P.Gamma.workers[0] });
    expect(again.status).toBe(409);
    expect((await request(app).get(`/api/providers/me/requests/${requestId}`).set(auth(P.Gamma.token))).body.data.request.canRespond).toBe(false);
    expect((await reject(other, requestId, offers.Alpha)).status).toBe(404);
  });

  it("refuses an offer whose 59-second deadline has passed, even before the timer runs", async () => {
    await freshDeadlines(requestId);
    await prisma.providerOffer.update({ where: { id: offers.Beta }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await accept(customer, requestId, offers.Beta)).status).toBe(409);
    expect((await getRequest(customer, requestId)).body.data.request.offers.map((o) => o.id)).toEqual([offers.Alpha]);
  });

  it("accepts one offer: one job, worker assigned, competing offers closed, workers released", async () => {
    await prisma.providerOffer.update({ where: { id: offers.Alpha }, data: { expiresAt: new Date(Date.now() + 59000) } });
    expect((await accept(P.Alpha.token, requestId, offers.Alpha)).status).toBe(403);
    expect((await accept(other, requestId, offers.Alpha)).status).toBe(404);

    const res = await accept(customer, requestId, offers.Alpha);
    expect(res.status).toBe(200);
    const r = res.body.data.request;
    expect(r.status).toBe("ACCEPTED");
    expect(r.offers).toEqual([]);
    expect(r.job.status).toBe("ASSIGNED");
    expect(r.job.estimatedPrice).toBe(1500);
    expect(r.job.provider).toEqual({ businessName: "Alpha Plumbing", phone: "+923001112233" });
    expect(r.job.worker.fullName).toBe("Worker Alpha1");

    const jobs = await prisma.job.findMany({ where: { requestId }, include: { history: true } });
    expect(jobs).toHaveLength(1);
    expect(jobs[0].history).toHaveLength(1);
    expect(jobs[0].history[0].toStatus).toBe("ASSIGNED");
    expect(await workerStatus(P.Alpha.workers[0])).toBe("ASSIGNED");
    expect((await prisma.workerReservation.findFirst({ where: { requestId, workerId: P.Alpha.workers[0] }, orderBy: { createdAt: "desc" } })).status).toBe("CONVERTED");
    // Beta's offer (past its deadline) is closed by the acceptance, or already expired by a sweeper
    // running elsewhere against the shared database (e.g. the deployed API). Either way its worker is freed.
    expect(["CLOSED", "EXPIRED"]).toContain((await prisma.providerOffer.findUnique({ where: { id: offers.Beta } })).status);
    expect(await workerStatus(P.Beta.workers[0])).toBe("AVAILABLE");
    expect(await prisma.requestBroadcast.count({ where: { requestId, endedAt: null } })).toBe(0);
  });

  it("shares the customer's contact and address only with the winning provider", async () => {
    const mine = (await request(app).get(`/api/providers/me/requests/${requestId}`).set(auth(P.Alpha.token))).body.data.request;
    expect(mine.accepted).toBe(true);
    expect(mine.job.customer.fullName).toBe("Accept Customer");
    expect(mine.job.customer.phone).toBe(`+92${customerPhone.slice(1)}`);
    expect(mine.job.location.addressLine).toBe(LOCATION.addressLine);
    const list = (await request(app).get("/api/providers/me/requests").set(auth(P.Alpha.token))).body.data.requests;
    expect(list.find((x) => x.requestId === requestId).accepted).toBe(true);

    const theirs = await request(app).get(`/api/providers/me/requests/${requestId}`).set(auth(P.Beta.token));
    expect(theirs.body.data.request.job).toBeNull();
    expect(JSON.stringify(theirs.body)).not.toContain(LOCATION.addressLine);
    expect(JSON.stringify(theirs.body)).not.toContain(customerPhone.slice(1));
  });

  it("cannot accept twice, withdraw an accepted offer, or cancel once the worker is on the way", async () => {
    expect((await accept(customer, requestId, offers.Alpha)).status).toBe(409);
    expect((await request(app).post(`/api/providers/me/requests/${requestId}/offer/withdraw`).set(auth(P.Alpha.token))).status).toBe(409);
    await prisma.job.updateMany({ where: { requestId }, data: { status: "ON_THE_WAY" } });
    const late = await request(app).post(`/api/requests/${requestId}/cancel`).set(auth(customer));
    expect(late.status).toBe(409);
    expect(late.body.message).toMatch(/on the way/);
    await prisma.job.updateMany({ where: { requestId }, data: { status: "ASSIGNED" } });
    expect(await prisma.job.count({ where: { requestId } })).toBe(1);
  });
});

describe("simultaneous acceptance", () => {
  it("two accepts of different offers at the same moment create exactly one job", async () => {
    const requestId = await newRequest(other);
    const beta = await makeOffer("Beta", requestId, 1, 1100);
    const gamma = await makeOffer("Gamma", requestId, 1, 1300);
    await freshDeadlines(requestId);
    const results = await Promise.all([accept(other, requestId, beta), accept(other, requestId, gamma)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await prisma.job.count({ where: { requestId } })).toBe(1);

    const winner = results[0].status === 200 ? "Beta" : "Gamma";
    const loser = winner === "Beta" ? "Gamma" : "Beta";
    expect(await workerStatus(P[winner].workers[1])).toBe("ASSIGNED");
    expect(await workerStatus(P[loser].workers[1])).toBe("AVAILABLE");
    const statuses = (await prisma.providerOffer.findMany({ where: { requestId } })).map((o) => o.status).sort();
    expect(statuses).toEqual(["ACCEPTED", "CLOSED"]);
  });
});
