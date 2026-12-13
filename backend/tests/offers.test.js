import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import request from "supertest";

vi.setConfig({ testTimeout: 120000, hookTimeout: 180000 });

vi.mock("../src/services/storage/storage.service.js", () => ({
  storePrivateImage: vi.fn(),
  deleteStoredImage: vi.fn(async () => {}),
  fetchPrivateImage: vi.fn(),
}));
vi.mock("../src/services/speech/groq.service.js", () => ({
  isConfigured: () => false, // descriptions stay as written; not under test here
  transcribeAudio: vi.fn(),
  rewriteInUrduScript: vi.fn(),
  describeInUrduAndRoman: vi.fn(),
}));

const { createApp } = await import("../src/app.js");
const { prisma } = await import("../src/config/prisma.js");
const { cleanupTestUsers, uniqueEmail, uniquePhone } = await import("./helpers.js");
const { hashPassword } = await import("../src/utils/password.js");
const { expireDueOffersAndReservations } = await import("../src/services/offer.service.js");
const { closeDueBroadcasts } = await import("../src/services/matching/broadcast.service.js");

const app = createApp();
const PASSWORD = "Secret#1234";
const auth = (t) => ({ Authorization: `Bearer ${t}` });

// Separate test area from other files. ~0.009° latitude ≈ 1 km.
const BASE = { latitude: 30.19, longitude: 71.47 };
const north = (km) => ({ latitude: BASE.latitude + km / 111.32, longitude: BASE.longitude });
const LOCATION = { addressLine: "House 7, Gulgasht", city: "Multan", ...BASE };

let plumbing, electrical, passwordHash, customer, customer2;
const P = {}; // providers: { token, id, workers: { name: id } }

async function login(identifier) {
  return (await request(app).post("/api/auth/login").send({ identifier, password: PASSWORD })).body.data.token;
}

async function makeProvider(name, { at, status = "APPROVED", workers }) {
  const email = uniqueEmail(`op-${name}`);
  const user = await prisma.user.create({
    data: {
      role: "PROVIDER",
      fullName: `Provider ${name}`,
      email,
      passwordHash,
      providerProfile: {
        create: { businessName: `Biz ${name}`, city: "Multan", ...at, coverageRadiusKm: 10, verificationStatus: status, isOnline: true, categories: { create: [{ categoryId: plumbing }] } },
      },
    },
    include: { providerProfile: true },
  });
  const ids = {};
  for (const [workerName, skills] of Object.entries(workers)) {
    const w = await prisma.user.create({
      data: {
        role: "WORKER",
        fullName: `Worker ${workerName}`,
        email: uniqueEmail(`ow-${workerName}`),
        passwordHash,
        worker: { create: { providerId: user.providerProfile.id, status: "AVAILABLE", skills: { create: skills.map((categoryId) => ({ categoryId })) } } },
      },
      include: { worker: true },
    });
    ids[workerName] = w.worker.id;
  }
  P[name] = { token: await login(email), id: user.providerProfile.id, workers: ids };
}

function createRequest(token, overrides = {}) {
  return request(app)
    .post("/api/requests")
    .set(auth(token))
    .send({
      categoryId: plumbing,
      serviceId: null,
      description: "Bathroom tap se paani lagataar tapak raha hai",
      location: LOCATION,
      radiusKm: 5,
      responseWindowMinutes: 10,
      preferredTime: "ASAP",
      imageIds: [],
      ...overrides,
    });
}

const path = (id, suffix = "") => `/api/providers/me/requests/${id}${suffix}`;
const reserve = (token, id, workerId) => request(app).post(path(id, "/reservation")).set(auth(token)).send({ workerId });
const offer = (token, id, body) => request(app).post(path(id, "/offer")).set(auth(token)).send(body);
const withdraw = (token, id) => request(app).post(path(id, "/offer/withdraw")).set(auth(token));
const detail = (token, id) => request(app).get(path(id)).set(auth(token));
const workerStatus = async (id) => (await prisma.worker.findUnique({ where: { id } })).status;
const activity = async (token, id) => (await request(app).get(`/api/requests/${id}`).set(auth(token))).body.data.request;
const GOOD_OFFER = { priceAmount: 1500, arrivalMinutes: 30, note: "Washer change, parts included" };

beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD);
  const cats = await prisma.serviceCategory.findMany({ where: { slug: { in: ["plumbing", "electrical"] } } });
  plumbing = cats.find((c) => c.slug === "plumbing").id;
  electrical = cats.find((c) => c.slug === "electrical").id;
  for (const n of [1, 2]) {
    const res = await request(app).post("/api/auth/register/customer").send({ fullName: "Offer Customer", email: uniqueEmail(`oc${n}`), phone: uniquePhone(), password: PASSWORD });
    if (n === 1) customer = res.body.data.token;
    else customer2 = res.body.data.token;
  }
  await makeProvider("alpha", { at: north(1), workers: { a1: [plumbing], a2: [plumbing], a3: [electrical] } });
  await makeProvider("beta", { at: north(2), workers: { b1: [plumbing] } });
});

afterAll(async () => {
  await cleanupTestUsers();
  await prisma.$disconnect();
});

describe("worker reservation and offers", () => {
  let requestId;

  beforeAll(async () => {
    requestId = (await createRequest(customer)).body.data.request.id;
  });

  it("lists only available workers skilled in the category", async () => {
    const res = await request(app).get(path(requestId, "/workers")).set(auth(P.alpha.token));
    expect(res.status).toBe(200);
    expect(res.body.data.workers.map((w) => w.id).sort()).toEqual([P.alpha.workers.a1, P.alpha.workers.a2].sort());
  });

  it("refuses an offer without a worker reservation", async () => {
    expect((await offer(P.alpha.token, requestId, GOOD_OFFER)).status).toBe(409);
  });

  it("reserves one worker and blocks a second hold or another provider's worker", async () => {
    const res = await reserve(P.alpha.token, requestId, P.alpha.workers.a1);
    expect(res.status).toBe(201);
    expect(res.body.data.reservation.status).toBe("PREPARING");
    const holdMs = new Date(res.body.data.reservation.expiresAt).getTime() - Date.now();
    expect(holdMs).toBeGreaterThan(2.5 * 60000);
    expect(holdMs).toBeLessThanOrEqual(3 * 60000 + 5000);
    expect(await workerStatus(P.alpha.workers.a1)).toBe("RESERVED");

    expect((await reserve(P.alpha.token, requestId, P.alpha.workers.a2)).status).toBe(409);
    expect((await reserve(P.beta.token, requestId, P.alpha.workers.a2)).status).toBe(409); // not their worker
    expect((await reserve(P.alpha.token, requestId, P.alpha.workers.a3)).status).toBe(409); // wrong skill (and already holding)
    const d = (await detail(P.alpha.token, requestId)).body.data.request;
    expect(d.reservation.worker.id).toBe(P.alpha.workers.a1);
    expect(d.canRespond).toBe(false);
  });

  it("validates the offer", async () => {
    expect((await offer(P.alpha.token, requestId, { ...GOOD_OFFER, priceAmount: 50 })).status).toBe(400);
    expect((await offer(P.alpha.token, requestId, { ...GOOD_OFFER, priceAmount: 99.5 })).status).toBe(400);
    expect((await offer(P.alpha.token, requestId, { priceAmount: 1500 })).status).toBe(400);
    expect((await offer(P.alpha.token, requestId, { ...GOOD_OFFER, arrivalMinutes: 300 })).status).toBe(400);
    expect((await offer(P.alpha.token, requestId, { ...GOOD_OFFER, atPreferredTime: true })).status).toBe(400);
    // "At the preferred time" is only for scheduled requests.
    expect((await offer(P.alpha.token, requestId, { priceAmount: 1500, atPreferredTime: true })).status).toBe(400);
  });

  it("submits an offer with its own 59-second deadline and shows the count to the customer", async () => {
    const res = await offer(P.alpha.token, requestId, GOOD_OFFER);
    expect(res.status).toBe(201);
    const o = res.body.data.request.offer;
    expect(o.status).toBe("PENDING");
    expect(o.priceAmount).toBe(1500);
    const ms = new Date(o.expiresAt).getTime() - Date.now();
    expect(ms).toBeGreaterThan(40000);
    expect(ms).toBeLessThanOrEqual(59000);
    expect(res.body.data.request.reservation.status).toBe("OFFERED");
    expect(res.body.data.request.canRespond).toBe(false);
    expect((await offer(P.alpha.token, requestId, GOOD_OFFER)).status).toBe(409);

    const r = await activity(customer, requestId);
    expect(r.activity.offersReceived).toBe(1);
    expect(r.activity.offersPending).toBe(1);
    // Pending offers keep the request in the provider's list.
    const list = (await request(app).get("/api/providers/me/requests").set(auth(P.alpha.token))).body.data.requests;
    expect(list.find((x) => x.requestId === requestId).pendingOffer.id).toBe(o.id);
  });

  it("withdrawing frees the worker and allows a new offer (one active at a time)", async () => {
    const res = await withdraw(P.alpha.token, requestId);
    expect(res.status).toBe(200);
    expect(res.body.data.request.offer.status).toBe("WITHDRAWN");
    expect(res.body.data.request.canRespond).toBe(true);
    expect(await workerStatus(P.alpha.workers.a1)).toBe("AVAILABLE");
    const reservation = await prisma.workerReservation.findFirst({ where: { requestId, workerId: P.alpha.workers.a1 } });
    expect(reservation.status).toBe("RELEASED");
    expect(reservation.releaseReason).toBe("OFFER_WITHDRAWN");
    expect((await withdraw(P.alpha.token, requestId)).status).toBe(409);

    expect((await reserve(P.alpha.token, requestId, P.alpha.workers.a2)).status).toBe(201);
    expect((await offer(P.alpha.token, requestId, { priceAmount: 1800, arrivalMinutes: 45 })).status).toBe(201);
    expect((await activity(customer, requestId)).activity.offersReceived).toBe(2);
  });

  it("expires offers after their deadline and frees the worker", async () => {
    await prisma.providerOffer.updateMany({ where: { requestId, status: "PENDING" }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect(await expireDueOffersAndReservations()).toBeGreaterThanOrEqual(1);
    const latest = await prisma.providerOffer.findFirst({ where: { requestId }, orderBy: { createdAt: "desc" } });
    expect(latest.status).toBe("EXPIRED");
    expect(await workerStatus(P.alpha.workers.a2)).toBe("AVAILABLE");
    expect((await activity(customer, requestId)).activity.offersPending).toBe(0);
  });

  it("expires an unused worker hold after the preparation time", async () => {
    expect((await reserve(P.beta.token, requestId, P.beta.workers.b1)).status).toBe(201);
    await prisma.workerReservation.updateMany({ where: { requestId, workerId: P.beta.workers.b1, status: "PREPARING" }, data: { expiresAt: new Date(Date.now() - 1000) } });
    await expireDueOffersAndReservations();
    expect(await workerStatus(P.beta.workers.b1)).toBe("AVAILABLE");
    const r = await prisma.workerReservation.findFirst({ where: { requestId, workerId: P.beta.workers.b1 } });
    expect(r.releaseReason).toBe("EXPIRED");
    expect((await offer(P.beta.token, requestId, GOOD_OFFER)).status).toBe(409);
  });

  it("keeps the request searching while an offer is pending after the window ends, then no response", async () => {
    expect((await reserve(P.alpha.token, requestId, P.alpha.workers.a1)).status).toBe(201);
    expect((await offer(P.alpha.token, requestId, GOOD_OFFER)).status).toBe(201);
    expect((await reserve(P.beta.token, requestId, P.beta.workers.b1)).status).toBe(201); // preparing when the window ends

    await prisma.requestBroadcast.updateMany({ where: { requestId, endedAt: null }, data: { startedAt: new Date(Date.now() - 700000), endsAt: new Date(Date.now() - 1000) } });
    await closeDueBroadcasts({ requestId });
    expect((await activity(customer, requestId)).status).toBe("SEARCHING");
    expect(await workerStatus(P.beta.workers.b1)).toBe("AVAILABLE"); // unsent hold released at window end
    expect(await workerStatus(P.alpha.workers.a1)).toBe("RESERVED"); // pending offer keeps its worker
    expect((await reserve(P.beta.token, requestId, P.beta.workers.b1)).status).toBe(409); // window closed

    await prisma.providerOffer.updateMany({ where: { requestId, status: "PENDING" }, data: { expiresAt: new Date(Date.now() - 1000) } });
    await expireDueOffersAndReservations();
    expect((await activity(customer, requestId)).status).toBe("NO_RESPONSE");
    expect(await workerStatus(P.alpha.workers.a1)).toBe("AVAILABLE");
  });
});

describe("skip, cancel and permissions", () => {
  it("skipping removes the request; not allowed with a pending offer", async () => {
    const id = (await createRequest(customer2)).body.data.request.id;
    expect((await reserve(P.alpha.token, id, P.alpha.workers.a1)).status).toBe(201);
    expect((await offer(P.alpha.token, id, GOOD_OFFER)).status).toBe(201);
    expect((await request(app).post(path(id, "/skip")).set(auth(P.alpha.token))).status).toBe(409);

    expect((await reserve(P.beta.token, id, P.beta.workers.b1)).status).toBe(201);
    expect((await request(app).post(path(id, "/skip")).set(auth(P.beta.token))).status).toBe(200);
    expect(await workerStatus(P.beta.workers.b1)).toBe("AVAILABLE"); // skipping releases the hold
    const list = (await request(app).get("/api/providers/me/requests").set(auth(P.beta.token))).body.data.requests;
    expect(list.some((x) => x.requestId === id)).toBe(false);
    expect((await reserve(P.beta.token, id, P.beta.workers.b1)).status).toBe(409);

    // Cancelling closes pending offers and frees their workers.
    const cancelled = await request(app).post(`/api/requests/${id}/cancel`).set(auth(customer2));
    expect(cancelled.body.data.request.status).toBe("CANCELLED");
    expect((await prisma.providerOffer.findFirst({ where: { requestId: id } })).status).toBe("CLOSED");
    expect(await workerStatus(P.alpha.workers.a1)).toBe("AVAILABLE");
    expect(await prisma.workerReservation.count({ where: { requestId: id, status: { in: ["PREPARING", "OFFERED"] } } })).toBe(0);
  });

  it("only one of two simultaneous holds on the same worker succeeds", async () => {
    const id1 = (await createRequest(customer)).body.data.request.id;
    const id2 = (await createRequest(customer2)).body.data.request.id;
    const results = await Promise.all([reserve(P.alpha.token, id1, P.alpha.workers.a2), reserve(P.alpha.token, id2, P.alpha.workers.a2)]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await prisma.workerReservation.count({ where: { workerId: P.alpha.workers.a2, status: { in: ["PREPARING", "OFFERED"] } } })).toBe(1);
    // A reserved worker cannot be deactivated or switched off manually.
    expect((await request(app).post(`/api/providers/me/workers/${P.alpha.workers.a2}/deactivate`).set(auth(P.alpha.token))).status).toBe(409);
    await request(app).post(`/api/requests/${id1}/cancel`).set(auth(customer));
    await request(app).post(`/api/requests/${id2}/cancel`).set(auth(customer2));
    expect(await workerStatus(P.alpha.workers.a2)).toBe("AVAILABLE");
  });

  it("customers and unverified providers cannot respond", async () => {
    const id = (await createRequest(customer)).body.data.request.id;
    expect((await reserve(customer, id, P.alpha.workers.a1)).status).toBe(403);
    await prisma.providerProfile.update({ where: { id: P.beta.id }, data: { verificationStatus: "PENDING" } });
    expect((await reserve(P.beta.token, id, P.beta.workers.b1)).status).toBe(403);
    await prisma.providerProfile.update({ where: { id: P.beta.id }, data: { verificationStatus: "APPROVED" } });
    await request(app).post(`/api/requests/${id}/cancel`).set(auth(customer));
  });
});
