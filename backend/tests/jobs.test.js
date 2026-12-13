import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import request from "supertest";
import sharp from "sharp";

vi.setConfig({ testTimeout: 180000, hookTimeout: 400000 });

let counter = 0;
vi.mock("../src/services/storage/storage.service.js", () => ({
  storePrivateImage: vi.fn(async () => {
    counter += 1;
    return { publicId: `test/jobs/${Date.now()}-${counter}-${Math.random()}`, version: 1, format: "jpg", resourceType: "image", deliveryType: "authenticated", bytes: 999, width: 400, height: 300 };
  }),
  deleteStoredImage: vi.fn(async () => {}),
  fetchPrivateImage: vi.fn(async () => ({ contentType: "image/jpeg", buffer: Buffer.from("img") })),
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

const BASE = { latitude: 33.9, longitude: 71.45 }; // separate test area
const LOCATION = { addressLine: "House 9, Street 1, Hayatabad", city: "Peshawar", ...BASE };

let plumbing, passwordHash, customer, other, photo;
const P = {};

async function login(identifier) {
  const res = await request(app).post("/api/auth/login").send({ identifier, password: PASSWORD });
  if (res.status !== 200) throw new Error(`login failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.data.token;
}

async function makeProvider(name, workerCount) {
  const email = uniqueEmail(`jp-${name.toLowerCase()}`);
  const user = await prisma.user.create({
    data: {
      role: "PROVIDER",
      fullName: `Provider ${name}`,
      email,
      passwordHash,
      providerProfile: {
        create: {
          businessName: `${name} Services`,
          businessPhone: "+923001112244",
          city: "Peshawar",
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
    const wEmail = uniqueEmail(`jw-${name.toLowerCase()}${n}`);
    const w = await prisma.user.create({
      data: {
        role: "WORKER",
        fullName: `Worker ${name}${n}`,
        email: wEmail,
        passwordHash,
        worker: { create: { providerId: user.providerProfile.id, status: "AVAILABLE", experienceYears: 2, skills: { create: [{ categoryId: plumbing }] } } },
      },
      include: { worker: true },
    });
    workers.push({ id: w.worker.id, token: await login(wEmail) });
  }
  P[name] = { token: await login(email), id: user.providerProfile.id, workers };
}

// Request → offer by Alpha's worker → customer accepts. Returns { requestId, jobId }.
async function acceptedJob(workerIndex, offer) {
  const created = await request(app)
    .post("/api/requests")
    .set(auth(customer))
    .send({ categoryId: plumbing, serviceId: null, description: "Kitchen ka nalka leak kar raha hai", location: LOCATION, radiusKm: 5, responseWindowMinutes: 10, preferredTime: "ASAP", imageIds: [] });
  expect(created.status).toBe(201);
  const requestId = created.body.data.request.id;
  const base = `/api/providers/me/requests/${requestId}`;
  expect((await request(app).post(`${base}/reservation`).set(auth(P.Alpha.token)).send({ workerId: P.Alpha.workers[workerIndex].id })).status).toBe(201);
  const sent = await request(app).post(`${base}/offer`).set(auth(P.Alpha.token)).send({ arrivalMinutes: 30, ...offer });
  expect(sent.status).toBe(201);
  const offerId = sent.body.data.request.offer.id;
  await prisma.providerOffer.update({ where: { id: offerId }, data: { expiresAt: new Date(Date.now() + 59000) } }); // remote DB latency
  const accepted = await request(app).post(`/api/requests/${requestId}/offers/${offerId}/accept`).set(auth(customer));
  expect(accepted.status).toBe(200);
  return { requestId, jobId: accepted.body.data.request.job.id };
}

const step = (token, jobId, action, body) => request(app).post(`/api/workers/me/jobs/${jobId}/${action}`).set(auth(token)).send(body ?? {});
const uploadPhoto = (token, jobId) =>
  request(app).post(`/api/workers/me/jobs/${jobId}/photos`).set(auth(token)).attach("file", photo, { filename: "done.jpg", contentType: "image/jpeg" });
const customerView = async (requestId) => (await request(app).get(`/api/requests/${requestId}`).set(auth(customer))).body.data.request;
const workerStatus = async (id) => (await prisma.worker.findUnique({ where: { id } })).status;

beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD);
  photo = await sharp({ create: { width: 400, height: 300, channels: 3, background: "#abc" } }).jpeg().toBuffer();
  plumbing = (await prisma.serviceCategory.findUnique({ where: { slug: "plumbing" } })).id;
  customer = (await request(app).post("/api/auth/register/customer").send({ fullName: "Job Customer", email: uniqueEmail("jcust"), phone: uniquePhone(), password: PASSWORD })).body.data.token;
  other = (await request(app).post("/api/auth/register/customer").send({ fullName: "Other Customer", email: uniqueEmail("jother"), phone: uniquePhone(), password: PASSWORD })).body.data.token;
  await makeProvider("Alpha", 3);
  await makeProvider("Beta", 1);
});

afterAll(async () => {
  await cleanupTestUsers();
  await prisma.$disconnect();
});

describe("offer price type", () => {
  it("requires an inspection fee for estimates and refuses one for fixed prices", async () => {
    const id = "00000000-0000-4000-8000-000000000000";
    const send = (body) => request(app).post(`/api/providers/me/requests/${id}/offer`).set(auth(P.Beta.token)).send({ priceAmount: 1000, arrivalMinutes: 30, ...body });
    expect((await send({ priceType: "ESTIMATE" })).status).toBe(400);
    expect((await send({ priceType: "FIXED", inspectionFee: 200 })).status).toBe(400);
  });
});

describe("fixed-price job: worker steps to payment", () => {
  let requestId, jobId;
  const W = () => P.Alpha.workers[0];

  beforeAll(async () => {
    ({ requestId, jobId } = await acceptedJob(0, { priceAmount: 1500 }));
    // A problem photo on the request, to check the assigned worker can see it.
    await prisma.requestImage.create({
      data: { requestId, uploadedById: (await prisma.serviceRequest.findUnique({ where: { id: requestId } })).customerId, publicId: `test/jobs/req-${Date.now()}`, version: 1, format: "jpg", bytes: 10 },
    });
  });

  it("shows the job only to its assigned worker, with the next step", async () => {
    const list = await request(app).get("/api/workers/me/jobs").set(auth(W().token));
    expect(list.status).toBe(200);
    const job = list.body.data.jobs.find((j) => j.id === jobId);
    expect(job.nextStep).toBe("CONFIRM");
    expect(job.priceType).toBe("FIXED");
    expect(job.agreedPrice).toBe(1500);
    expect(job.customer.fullName).toBe("Job Customer");
    expect(job.location.addressLine).toContain("Hayatabad");

    expect((await request(app).get(`/api/workers/me/jobs/${jobId}`).set(auth(P.Alpha.workers[1].token))).status).toBe(404);
    expect((await request(app).get(`/api/workers/me/jobs/${jobId}`).set(auth(P.Beta.workers[0].token))).status).toBe(404);
    expect((await step(P.Beta.workers[0].token, jobId, "confirm")).status).toBe(404);
    expect((await step(customer, jobId, "confirm")).status).toBe(403);
  });

  it("lets the assigned worker see the request's problem photos", async () => {
    const image = await prisma.requestImage.findFirst({ where: { requestId } });
    expect((await request(app).get(`/api/requests/images/${image.id}/file`).set(auth(W().token))).status).toBe(200);
    expect((await request(app).get(`/api/requests/images/${image.id}/file`).set(auth(P.Alpha.workers[1].token))).status).toBe(404);
  });

  it("moves step by step and refuses steps out of order", async () => {
    expect((await step(W().token, jobId, "on-the-way")).status).toBe(409); // must confirm first
    const confirmed = await step(W().token, jobId, "confirm");
    expect(confirmed.status).toBe(200);
    expect(confirmed.body.data.job.nextStep).toBe("START_TRAVEL");
    expect((await step(W().token, jobId, "confirm")).status).toBe(409);
    expect((await step(W().token, jobId, "arrived")).status).toBe(409);

    const here = { latitude: BASE.latitude + 0.005, longitude: BASE.longitude };
    expect((await step(W().token, jobId, "location", here)).status).toBe(409); // not travelling yet

    expect((await step(W().token, jobId, "on-the-way")).body.data.job.status).toBe("ON_THE_WAY");
    expect(await workerStatus(W().id)).toBe("BUSY");
  });

  it("shares the worker's live location only while on the way, then clears it", async () => {
    const here = { latitude: BASE.latitude + 0.005, longitude: BASE.longitude + 0.001 };
    expect((await step(P.Alpha.workers[1].token, jobId, "location", here)).status).toBe(404); // not their job
    expect((await step(customer, jobId, "location", here)).status).toBe(403);
    expect((await step(W().token, jobId, "location", { latitude: 120, longitude: 0 })).status).toBe(400);
    expect((await step(W().token, jobId, "location", { ...here, workerId: "x" })).status).toBe(400);

    const shared = await step(W().token, jobId, "location", here);
    expect(shared.status).toBe(200);
    const seen = (await customerView(requestId)).job.workerLocation;
    expect(seen).toMatchObject(here);
    expect(seen.updatedAt).toBeTruthy();
    const provider = await request(app).get(`/api/providers/me/jobs/${jobId}`).set(auth(P.Alpha.token));
    expect(provider.body.data.job.workerLocation).toMatchObject(here);

    expect((await step(W().token, jobId, "arrived")).body.data.job.status).toBe("INSPECTION");
    expect((await customerView(requestId)).job.workerLocation).toBeNull();
    const row = await prisma.job.findUnique({ where: { id: jobId } });
    expect([row.workerLatitude, row.workerLongitude, row.workerLocationAt]).toEqual([null, null, null]);
    expect((await step(W().token, jobId, "location", here)).status).toBe(409);
  });

  it("does not allow a new price on a fixed-price job", async () => {
    const res = await step(W().token, jobId, "inspection", { findings: ["BIGGER_PROBLEM"], action: "REVISE", amount: 3000, reason: "Pipe is broken" });
    expect(res.status).toBe(400);
    const started = await step(W().token, jobId, "inspection", { findings: ["AS_DESCRIBED"], note: "Washer replaced", action: "CONTINUE" });
    expect(started.status).toBe(200);
    expect(started.body.data.job.status).toBe("IN_PROGRESS");
    expect(started.body.data.job.inspection.findings).toEqual(["AS_DESCRIBED"]);
  });

  it("needs a completion photo before the work can be finished", async () => {
    expect((await step(W().token, jobId, "complete")).status).toBe(400);
    const up = await uploadPhoto(W().token, jobId);
    expect(up.status).toBe(201);
    const photoId = up.body.data.job.photos[0].id;

    const file = (t) => request(app).get(`/api/jobs/photos/${photoId}/file`).set(auth(t));
    expect((await file(customer)).status).toBe(200);
    expect((await file(P.Alpha.token)).status).toBe(200);
    expect((await file(W().token)).status).toBe(200);
    expect((await file(other)).status).toBe(404);
    expect((await file(P.Beta.token)).status).toBe(404);

    const done = await step(W().token, jobId, "complete");
    expect(done.status).toBe(200);
    expect(done.body.data.job.status).toBe("COMPLETED");
    expect(done.body.data.job.amountDue).toBe(1500);
    expect((await uploadPhoto(W().token, jobId)).status).toBe(409);
  });

  it("records payment of the agreed price and frees the worker", async () => {
    expect((await step(W().token, jobId, "payment", { amount: 1000 })).status).toBe(400);
    const paid = await step(W().token, jobId, "payment", { amount: 1500 });
    expect(paid.status).toBe(200);
    expect(paid.body.data.job.status).toBe("PAID");
    expect(paid.body.data.job.amountPaid).toBe(1500);
    expect(await workerStatus(W().id)).toBe("AVAILABLE");
    expect((await prisma.serviceRequest.findUnique({ where: { id: requestId } })).status).toBe("COMPLETED");
    expect((await step(W().token, jobId, "payment", { amount: 1500 })).status).toBe(409);

    const view = await customerView(requestId);
    expect(view.job.status).toBe("PAID");
    expect(view.job.history.map((h) => h.toStatus)).toEqual(["ASSIGNED", "ASSIGNED", "ON_THE_WAY", "INSPECTION", "IN_PROGRESS", "COMPLETED", "PAID"]);
  });

  it("lists the job in the provider's past jobs (view only)", async () => {
    const past = await request(app).get("/api/providers/me/jobs?scope=past").set(auth(P.Alpha.token));
    expect(past.status).toBe(200);
    expect(past.body.data.jobs.some((j) => j.id === jobId)).toBe(true);
    expect((await request(app).get(`/api/providers/me/jobs/${jobId}`).set(auth(P.Beta.token))).status).toBe(404);
  });
});

describe("estimate job: revised price approved", () => {
  let requestId, jobId;
  const W = () => P.Alpha.workers[1];

  beforeAll(async () => {
    ({ requestId, jobId } = await acceptedJob(1, { priceAmount: 1000, priceType: "ESTIMATE", inspectionFee: 300 }));
    await step(W().token, jobId, "confirm");
    await step(W().token, jobId, "on-the-way");
    await step(W().token, jobId, "arrived");
  });

  it("sends the new price to the customer and waits", async () => {
    const res = await step(W().token, jobId, "inspection", { findings: ["BIGGER_PROBLEM", "NEEDS_PARTS"], action: "REVISE", amount: 2500, reason: "Main pipe needs replacing" });
    expect(res.status).toBe(200);
    expect(res.body.data.job.status).toBe("PRICE_APPROVAL_PENDING");
    expect(res.body.data.job.nextStep).toBe("WAIT_FOR_CUSTOMER");
    expect(res.body.data.job.agreedPrice).toBe(1000); // unchanged until the customer approves

    const view = await customerView(requestId);
    expect(view.job.pendingRevision.amount).toBe(2500);
    expect(view.job.pendingRevision.reason).toBe("Main pipe needs replacing");
    expect(view.job.inspectionFee).toBe(300);
    expect(view.job.estimatedPrice).toBe(1000);
  });

  it("blocks work and other customers while the price is pending", async () => {
    expect((await step(W().token, jobId, "inspection", { findings: ["AS_DESCRIBED"], action: "CONTINUE" })).status).toBe(409);
    expect((await step(W().token, jobId, "complete")).status).toBe(400);
    expect((await request(app).post(`/api/requests/${requestId}/price-decision`).set(auth(other)).send({ approve: true })).status).toBe(404);
  });

  it("approval makes the new price the agreed price and starts work", async () => {
    const res = await request(app).post(`/api/requests/${requestId}/price-decision`).set(auth(customer)).send({ approve: true });
    expect(res.status).toBe(200);
    expect(res.body.data.request.job.status).toBe("IN_PROGRESS");
    expect(res.body.data.request.job.agreedPrice).toBe(2500);
    expect(res.body.data.request.job.priceRevisions[0].status).toBe("APPROVED");
    expect((await request(app).post(`/api/requests/${requestId}/price-decision`).set(auth(customer)).send({ approve: false })).status).toBe(409);
  });
});

describe("estimate job: revised price rejected", () => {
  let requestId, jobId;
  const W = () => P.Alpha.workers[2];

  beforeAll(async () => {
    ({ requestId, jobId } = await acceptedJob(2, { priceAmount: 800, priceType: "ESTIMATE", inspectionFee: 300 }));
    await step(W().token, jobId, "confirm");
    await step(W().token, jobId, "on-the-way");
    await step(W().token, jobId, "arrived");
    await step(W().token, jobId, "inspection", { findings: ["DIFFERENT_PROBLEM"], action: "REVISE", amount: 4000, reason: "Wall has to be opened" });
  });

  it("closes the job as inspection only, with only the fee due", async () => {
    const res = await request(app).post(`/api/requests/${requestId}/price-decision`).set(auth(customer)).send({ approve: false });
    expect(res.status).toBe(200);
    expect(res.body.data.request.job.status).toBe("INSPECTION_ONLY");
    expect(res.body.data.request.job.amountDue).toBe(300);
    expect(res.body.data.request.job.agreedPrice).toBe(800);

    const job = (await request(app).get(`/api/workers/me/jobs/${jobId}`).set(auth(W().token))).body.data.job;
    expect(job.nextStep).toBe("COLLECT_INSPECTION_FEE");
    expect((await uploadPhoto(W().token, jobId)).status).toBe(409);
    expect((await step(W().token, jobId, "complete")).status).toBe(400);
  });

  it("records the inspection fee and frees the worker", async () => {
    expect((await step(W().token, jobId, "payment", { amount: 800 })).status).toBe(400);
    const paid = await step(W().token, jobId, "payment", { amount: 300 });
    expect(paid.status).toBe(200);
    expect(paid.body.data.job.status).toBe("INSPECTION_ONLY");
    expect(paid.body.data.job.amountPaid).toBe(300);
    expect(paid.body.data.job.nextStep).toBe(null);
    expect(await workerStatus(W().id)).toBe("AVAILABLE");
    expect((await prisma.serviceRequest.findUnique({ where: { id: requestId } })).status).toBe("COMPLETED");

    const active = (await request(app).get("/api/workers/me/jobs").set(auth(W().token))).body.data.jobs;
    expect(active.some((j) => j.id === jobId)).toBe(false);
  });
});
