// Multi-service requests (decision 2026-12-12): up to 3 services, only when one business offers them
// together with one worker skilled in all of them; only such businesses receive the request.
import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import request from "supertest";

vi.setConfig({ testTimeout: 120000, hookTimeout: 180000 });

vi.mock("../src/services/speech/groq.service.js", () => ({
  isConfigured: () => true,
  transcribeAudio: vi.fn(async () => ""),
  rewriteInUrduScript: vi.fn(async () => ""),
  describeInUrduAndRoman: vi.fn(async () => ({ urdu: "پانی لیک ہو رہا ہے اور بجلی بند ہے", roman: "Paani leak ho raha hai aur bijli band hai" })),
}));

const { createApp } = await import("../src/app.js");
const { prisma } = await import("../src/config/prisma.js");
const { cleanupTestUsers, uniqueEmail, uniquePhone } = await import("./helpers.js");
const { hashPassword } = await import("../src/utils/password.js");

const app = createApp();
const PASSWORD = "Secret#1234";
const auth = (t) => ({ Authorization: `Bearer ${t}` });

// Test area away from the other test files' locations. ~0.009° latitude ≈ 1 km.
const BASE = { latitude: 24.7, longitude: 67.3 };
const north = (km) => ({ latitude: BASE.latitude + km / 111.32, longitude: BASE.longitude });
const LOCATION = { addressLine: "House 7, Street 3", city: "Karachi", ...BASE };

let plumbing, electrical, lonely, customer, passwordHash;
const P = {}; // providers: { token, id, workers: { name: id } }

async function login(identifier) {
  return (await request(app).post("/api/auth/login").send({ identifier, password: PASSWORD })).body.data.token;
}

// workers: { name: [categoryIds] }
async function makeProvider(name, { categories, workers }) {
  const email = uniqueEmail(`ms-${name}`);
  const user = await prisma.user.create({
    data: {
      role: "PROVIDER",
      fullName: `Provider ${name}`,
      email,
      passwordHash,
      providerProfile: {
        create: {
          businessName: `Biz ${name}`,
          addressLine: "Shop 1",
          city: "Karachi",
          ...north(1),
          coverageRadiusKm: 10,
          verificationStatus: "APPROVED",
          isOnline: true,
          categories: { create: categories.map((categoryId) => ({ categoryId })) },
        },
      },
    },
    include: { providerProfile: true },
  });
  const ids = {};
  for (const [workerName, skills] of Object.entries(workers)) {
    const w = await prisma.user.create({
      data: {
        role: "WORKER",
        fullName: `Worker ${name}-${workerName}`,
        email: uniqueEmail(`msw-${name}-${workerName}`),
        passwordHash,
        worker: { create: { providerId: user.providerProfile.id, status: "AVAILABLE", skills: { create: skills.map((categoryId) => ({ categoryId })) } } },
      },
      include: { worker: true },
    });
    ids[workerName] = w.worker.id;
  }
  P[name] = { token: await login(email), id: user.providerProfile.id, workers: ids };
}

function createRequest(services, extra = {}) {
  return request(app)
    .post("/api/requests")
    .set(auth(customer))
    .send({
      services,
      description: "Kitchen ka pipe leak hai aur light bhi nahi aa rahi",
      location: LOCATION,
      radiusKm: 5,
      responseWindowMinutes: 10,
      preferredTime: "ASAP",
      imageIds: [],
      ...extra,
    });
}

const combinable = (ids) => request(app).get("/api/requests/combinable").query({ categoryIds: ids.join(",") }).set(auth(customer));
const incoming = (token) => request(app).get("/api/providers/me/requests").set(auth(token));

beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD);
  const cats = await prisma.serviceCategory.findMany({ where: { isActive: true }, select: { id: true, slug: true } });
  plumbing = cats.find((c) => c.slug === "plumbing").id;
  electrical = cats.find((c) => c.slug === "electrical").id;
  // A category that no existing worker anywhere combines with plumbing, so the test does not depend on other data.
  const paired = await prisma.workerSkill.findMany({ where: { worker: { skills: { some: { categoryId: plumbing } } } }, select: { categoryId: true } });
  const taken = new Set([plumbing, electrical, ...paired.map((p) => p.categoryId)]);
  lonely = cats.find((c) => !taken.has(c.id))?.id;

  const res = await request(app).post("/api/auth/register/customer").send({ fullName: "Multi Customer", email: uniqueEmail("ms-c"), phone: uniquePhone(), password: PASSWORD });
  customer = res.body.data.token;

  // Offers both, with one worker who can do both (and one who can only do plumbing).
  await makeProvider("both", { categories: [plumbing, electrical], workers: { allround: [plumbing, electrical], plumber: [plumbing] } });
  // Offers both, but no single worker can do both.
  await makeProvider("split", { categories: [plumbing, electrical], workers: { plumber: [plumbing], electrician: [electrical] } });
  await makeProvider("plumbonly", { categories: [plumbing], workers: { plumber: [plumbing] } });
  await makeProvider("eleconly", { categories: [electrical], workers: { electrician: [electrical] } });
});

afterAll(async () => {
  await cleanupTestUsers();
  await prisma.$disconnect();
});

describe("which services can be combined", () => {
  it("offers a service that one business does together with the chosen one", async () => {
    const res = await combinable([plumbing]);
    expect(res.status).toBe(200);
    expect(res.body.data.categoryIds).toContain(electrical);
    expect(res.body.data.categoryIds).not.toContain(plumbing);
    if (lonely) expect(res.body.data.categoryIds).not.toContain(lonely);
  });

  it("validates the query", async () => {
    expect((await combinable([])).status).toBe(400);
    expect((await combinable(["not-a-uuid"])).status).toBe(400);
    expect((await combinable([plumbing, electrical, lonely ?? plumbing])).status).toBe(400); // already at the maximum
  });
});

describe("creating a multi-service request", () => {
  let requestId;

  it("saves every service in order and sends it only to businesses with one worker who can do all of them", async () => {
    const res = await createRequest([
      { categoryId: plumbing, serviceId: null },
      { categoryId: electrical, serviceId: null },
    ]);
    expect(res.status).toBe(201);
    const r = res.body.data.request;
    requestId = r.id;
    expect(r.services.map((s) => s.category.id)).toEqual([plumbing, electrical]);
    expect(r.category.id).toBe(plumbing); // main service kept on the request row
    expect(r.activity.providersNotified).toBe(1);

    const recipients = await prisma.requestRecipient.findMany({ where: { requestId } });
    expect(recipients.map((x) => x.providerId)).toEqual([P.both.id]);
    for (const name of ["split", "plumbonly", "eleconly"]) {
      const list = await incoming(P[name].token);
      expect(list.body.data.requests.some((x) => x.requestId === requestId)).toBe(false);
    }
    const card = (await incoming(P.both.token)).body.data.requests.find((x) => x.requestId === requestId);
    expect(card.services.map((s) => s.category.id)).toEqual([plumbing, electrical]);
  });

  it("lets the provider choose and reserve only a worker skilled in every service", async () => {
    const path = (suffix) => `/api/providers/me/requests/${requestId}${suffix}`;
    const list = await request(app).get(path("/workers")).set(auth(P.both.token));
    expect(list.status).toBe(200);
    expect(list.body.data.workers.map((w) => w.id)).toEqual([P.both.workers.allround]);

    const wrong = await request(app).post(path("/reservation")).set(auth(P.both.token)).send({ workerId: P.both.workers.plumber });
    expect(wrong.status).toBe(409);
    const right = await request(app).post(path("/reservation")).set(auth(P.both.token)).send({ workerId: P.both.workers.allround });
    expect(right.status).toBe(201);
    await request(app).delete(path("/reservation")).set(auth(P.both.token));
  });

  it("refuses services that no business offers together", async () => {
    if (!lonely) return;
    const res = await createRequest([{ categoryId: plumbing }, { categoryId: lonely }]);
    expect(res.status).toBe(400);
    expect(res.body.details.some((d) => d.field === "services")).toBe(true);
  });

  it("refuses duplicates and more than 3 services", async () => {
    expect((await createRequest([{ categoryId: plumbing }, { categoryId: plumbing }])).status).toBe(400);
    const four = [plumbing, electrical, lonely ?? plumbing, plumbing].map((categoryId) => ({ categoryId }));
    expect((await createRequest(four)).status).toBe(400);
  });

  it("still accepts the single-service form", async () => {
    await prisma.serviceRequest.updateMany({ where: { id: requestId }, data: { status: "CANCELLED" } });
    const res = await createRequest(undefined, { categoryId: plumbing, serviceId: null });
    expect(res.status).toBe(201);
    expect(res.body.data.request.services.map((s) => s.category.id)).toEqual([plumbing]);
  });
});
