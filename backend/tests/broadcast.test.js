import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import request from "supertest";
import sharp from "sharp";

vi.setConfig({ testTimeout: 120000, hookTimeout: 180000 });

let counter = 0;
vi.mock("../src/services/storage/storage.service.js", () => ({
  storePrivateImage: vi.fn(async () => {
    counter += 1;
    return { publicId: `test/broadcast/${Date.now()}-${counter}-${Math.random()}`, version: 1, format: "jpg", resourceType: "image", deliveryType: "authenticated", bytes: 999, width: 800, height: 600 };
  }),
  deleteStoredImage: vi.fn(async () => {}),
  fetchPrivateImage: vi.fn(async () => ({ contentType: "image/jpeg", buffer: Buffer.from("img") })),
}));

const URDU = "کچن سنک کے نیچے پائپ سے پانی لیک ہو رہا ہے";
const ROMAN = "Kitchen sink ke neeche pipe se paani leak ho raha hai";
const groq = { failVersions: false };
vi.mock("../src/services/speech/groq.service.js", () => ({
  isConfigured: () => true,
  transcribeAudio: vi.fn(async () => ""),
  rewriteInUrduScript: vi.fn(async () => ""),
  describeInUrduAndRoman: vi.fn(async () => {
    if (groq.failVersions) throw new Error("upstream down");
    return { urdu: URDU, roman: ROMAN };
  }),
}));

const { createApp } = await import("../src/app.js");
const { prisma } = await import("../src/config/prisma.js");
const { cleanupTestUsers, uniqueEmail, uniquePhone } = await import("./helpers.js");
const { hashPassword } = await import("../src/utils/password.js");
const { closeDueBroadcasts } = await import("../src/services/matching/broadcast.service.js");
const { retryStaleSubmittedRequests } = await import("../src/services/request.service.js");

const app = createApp();
const PASSWORD = "Secret#1234";
const auth = (t) => ({ Authorization: `Bearer ${t}` });

// Test area far from other test files' locations. ~0.009° latitude ≈ 1 km.
const BASE = { latitude: 24.86, longitude: 67.01 };
const north = (km) => ({ latitude: BASE.latitude + km / 111.32, longitude: BASE.longitude });
const LOCATION = { addressLine: "Plot 12, Block 5, Clifton", city: "Karachi", ...BASE };

let plumbing, electrical, customer, customer2, image, passwordHash;
const P = {}; // providers by name: { token, id }

async function login(identifier) {
  return (await request(app).post("/api/auth/login").send({ identifier, password: PASSWORD })).body.data.token;
}

async function makeProvider(name, { at, coverage = 10, status = "APPROVED", online = true, categories, workerStatus = "AVAILABLE", workerSkills, suspended = false }) {
  const email = uniqueEmail(`bp-${name}`);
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
          ...at,
          coverageRadiusKm: coverage,
          verificationStatus: status,
          isOnline: online,
          categories: { create: (categories ?? [plumbing]).map((categoryId) => ({ categoryId })) },
        },
      },
    },
    include: { providerProfile: true },
  });
  if (workerStatus) {
    await prisma.user.create({
      data: {
        role: "WORKER",
        fullName: `Worker ${name}`,
        email: uniqueEmail(`bw-${name}`),
        passwordHash,
        worker: {
          create: {
            providerId: user.providerProfile.id,
            status: workerStatus,
            skills: { create: (workerSkills ?? [plumbing]).map((categoryId) => ({ categoryId })) },
          },
        },
      },
    });
  }
  const token = await login(email);
  if (suspended) await prisma.user.update({ where: { id: user.id }, data: { status: "SUSPENDED" } });
  P[name] = { token, id: user.providerProfile.id };
}

function createRequest(token, overrides = {}) {
  return request(app)
    .post("/api/requests")
    .set(auth(token))
    .send({
      categoryId: plumbing,
      serviceId: null,
      description: "Kitchen sink ke neeche pipe se paani leak ho raha hai",
      location: LOCATION,
      radiusKm: 5,
      responseWindowMinutes: 10,
      preferredTime: "ASAP",
      imageIds: [],
      ...overrides,
    });
}

const getRequest = (token, id) => request(app).get(`/api/requests/${id}`).set(auth(token));
const incoming = (token) => request(app).get("/api/providers/me/requests").set(auth(token));
const expand = (token, id, radiusKm) => request(app).post(`/api/requests/${id}/expand`).set(auth(token)).send({ radiusKm });

async function endWindow(requestId) {
  await prisma.requestBroadcast.updateMany({ where: { requestId, endedAt: null }, data: { endsAt: new Date(Date.now() - 1000), startedAt: new Date(Date.now() - 600000) } });
  await closeDueBroadcasts({ requestId });
}

beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD);
  image = await sharp({ create: { width: 800, height: 600, channels: 3, background: "#cde" } }).jpeg().toBuffer();
  const cats = await prisma.serviceCategory.findMany({ where: { slug: { in: ["plumbing", "electrical"] } } });
  plumbing = cats.find((c) => c.slug === "plumbing").id;
  electrical = cats.find((c) => c.slug === "electrical").id;

  for (const [name, path] of [["c1", "customer"], ["c2", "customer"]]) {
    const res = await request(app).post(`/api/auth/register/${path}`).send({ fullName: "Broadcast Customer", email: uniqueEmail(`b${name}`), phone: uniquePhone(), password: PASSWORD });
    if (name === "c1") customer = res.body.data.token;
    else customer2 = res.body.data.token;
  }

  await makeProvider("near", { at: north(2) }); // eligible at 5 km
  await makeProvider("mid", { at: north(8) }); // eligible only after expanding to 10 km
  await makeProvider("pending", { at: north(1), status: "PENDING" });
  await makeProvider("offline", { at: north(1), online: false });
  await makeProvider("busy", { at: north(1), workerStatus: "BUSY" });
  await makeProvider("noworker", { at: north(1), workerStatus: null });
  await makeProvider("wrongskill", { at: north(1), workerSkills: [electrical] });
  await makeProvider("othercat", { at: north(1), categories: [electrical], workerSkills: [electrical] });
  await makeProvider("smallcoverage", { at: north(4), coverage: 3 }); // customer is outside the provider's own area
  await makeProvider("suspended", { at: north(1), suspended: true });
});

afterAll(async () => {
  await cleanupTestUsers();
  await prisma.$disconnect();
});

describe("matching and first broadcast", () => {
  let requestId, imageId;

  it("broadcasts only to eligible providers and stores both description versions", async () => {
    imageId = (await request(app).post("/api/requests/images").set(auth(customer)).attach("file", image, { filename: "p.jpg", contentType: "image/jpeg" })).body.data.image.id;
    const res = await createRequest(customer, { imageIds: [imageId] });
    expect(res.status).toBe(201);
    const r = res.body.data.request;
    requestId = r.id;
    expect(r.status).toBe("SEARCHING");
    expect(r.round).toBe(1);
    expect(new Date(r.searchEndsAt).getTime()).toBeGreaterThan(Date.now() + 9 * 60000);
    expect(r.activity.providersNotified).toBe(1);
    expect(r.activity.canExpand).toBe(false); // someone was notified and the window is still open

    const recipients = await prisma.requestRecipient.findMany({ where: { requestId } });
    expect(recipients.map((x) => x.providerId)).toEqual([P.near.id]);
    expect(recipients[0].distanceKm).toBeGreaterThan(1.9);
    expect(recipients[0].distanceKm).toBeLessThan(2.1);

    const row = await prisma.serviceRequest.findUnique({ where: { id: requestId } });
    expect(row.descriptionUrdu).toBe(URDU);
    expect(row.descriptionRoman).toBe(ROMAN);
  });

  it("shows the request to notified providers only, without the exact address", async () => {
    const list = await incoming(P.near.token);
    expect(list.status).toBe(200);
    const card = list.body.data.requests.find((x) => x.requestId === requestId);
    expect(card).toBeTruthy();
    expect(card.language).toBe("ROMAN_URDU");
    expect(card.description).toBe(ROMAN);
    expect(card.city).toBe("Karachi");
    expect(JSON.stringify(card)).not.toContain(LOCATION.addressLine);
    expect(card.viewed).toBe(false);

    for (const name of ["mid", "pending", "offline", "busy", "noworker", "wrongskill", "othercat", "smallcoverage"]) {
      const other = await incoming(P[name].token);
      expect(other.body.data.requests.some((x) => x.requestId === requestId)).toBe(false);
    }
    expect((await request(app).get(`/api/providers/me/requests/${requestId}`).set(auth(P.mid.token))).status).toBe(404);
  });

  it("lets a notified provider see the photos; others cannot", async () => {
    const url = `/api/requests/images/${imageId}/file`;
    expect((await request(app).get(url).set(auth(P.near.token))).status).toBe(200);
    expect((await request(app).get(url).set(auth(P.mid.token))).status).toBe(404);
  });

  it("records a view once and shows it in the customer's activity", async () => {
    const detail = await request(app).get(`/api/providers/me/requests/${requestId}`).set(auth(P.near.token));
    expect(detail.status).toBe(200);
    expect(detail.body.data.request.viewed).toBe(true);
    expect(detail.body.data.request.isOpen).toBe(true);
    await request(app).get(`/api/providers/me/requests/${requestId}`).set(auth(P.near.token));
    const r = (await getRequest(customer, requestId)).body.data.request;
    expect(r.activity.providersViewed).toBe(1);
  });

  it("uses the provider's language choice", async () => {
    expect((await request(app).patch("/api/providers/me/preferences").set(auth(P.near.token)).send({ descriptionLanguage: "HINDI" })).status).toBe(400);
    expect((await request(app).patch("/api/providers/me/preferences").set(auth(customer)).send({ descriptionLanguage: "URDU" })).status).toBe(403);
    const res = await request(app).patch("/api/providers/me/preferences").set(auth(P.near.token)).send({ descriptionLanguage: "URDU" });
    expect(res.status).toBe(200);
    const card = (await incoming(P.near.token)).body.data.requests.find((x) => x.requestId === requestId);
    expect(card.language).toBe("URDU");
    expect(card.description).toBe(URDU);
    expect(card.descriptions.roman).toBe(ROMAN);
    const me = await request(app).get("/api/providers/me").set(auth(P.near.token));
    expect(me.body.data.provider.descriptionLanguage).toBe("URDU");
  });

  it("does not allow expanding while providers are still deciding", async () => {
    expect((await expand(customer, requestId, 10)).status).toBe(409);
  });

  it("ends the response window, then expands the radius without notifying anyone twice", async () => {
    await endWindow(requestId);
    let r = (await getRequest(customer, requestId)).body.data.request;
    expect(r.status).toBe("NO_RESPONSE");
    expect(r.searchEndsAt).toBeNull();
    expect(r.activity.canExpand).toBe(true);
    expect(r.activity.expandOptionsKm).toEqual([10, 15, 20]);
    expect((await incoming(P.near.token)).body.data.requests.some((x) => x.requestId === requestId)).toBe(false);

    expect((await expand(customer, requestId, 5)).status).toBe(400);
    expect((await expand(customer2, requestId, 10)).status).toBe(404);
    const res = await expand(customer, requestId, 10);
    expect(res.status).toBe(200);
    r = res.body.data.request;
    expect(r.id).toBe(requestId);
    expect(r.status).toBe("SEARCHING");
    expect(r.round).toBe(2);
    expect(r.radiusKm).toBe(10);
    expect(r.activity.currentRoundNotified).toBe(1);
    expect(r.activity.providersNotified).toBe(2);

    const recipients = await prisma.requestRecipient.findMany({ where: { requestId }, include: { broadcast: true } });
    expect(recipients).toHaveLength(2);
    expect(recipients.find((x) => x.providerId === P.mid.id).broadcast.round).toBe(2);
    expect((await incoming(P.mid.token)).body.data.requests.some((x) => x.requestId === requestId)).toBe(true);
    // The provider from round 1 is not notified again and its old round is closed.
    expect((await incoming(P.near.token)).body.data.requests.some((x) => x.requestId === requestId)).toBe(false);
    expect(await prisma.requestBroadcast.count({ where: { requestId } })).toBe(2);
  });

  it("cancelling stops the broadcast", async () => {
    const res = await request(app).post(`/api/requests/${requestId}/cancel`).set(auth(customer));
    expect(res.body.data.request.status).toBe("CANCELLED");
    expect(res.body.data.request.activity.canExpand).toBe(false);
    expect(await prisma.requestBroadcast.count({ where: { requestId, endedAt: null } })).toBe(0);
    expect((await incoming(P.mid.token)).body.data.requests.some((x) => x.requestId === requestId)).toBe(false);
    expect((await expand(customer, requestId, 15)).status).toBe(409);
  });
});

describe("no providers nearby", () => {
  it("allows widening the search immediately when nobody was notified", async () => {
    const far = { addressLine: "Remote place", city: "Nowhere", latitude: 25.5, longitude: 68.5 };
    const created = (await createRequest(customer2, { location: far })).body.data.request;
    expect(created.status).toBe("SEARCHING");
    expect(created.activity.providersNotified).toBe(0);
    expect(created.activity.canExpand).toBe(true);
    const res = await expand(customer2, created.id, 20);
    expect(res.status).toBe(200);
    expect(res.body.data.request.round).toBe(2);
    expect(res.body.data.request.activity.canExpand).toBe(false); // already at the largest radius
    await request(app).post(`/api/requests/${created.id}/cancel`).set(auth(customer2));
  });

  it("only one of two simultaneous expansions succeeds", async () => {
    const far = { addressLine: "Remote place", city: "Nowhere", latitude: 25.5, longitude: 68.5 };
    const created = (await createRequest(customer2, { location: far })).body.data.request;
    const results = await Promise.all([expand(customer2, created.id, 10), expand(customer2, created.id, 10)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await prisma.requestBroadcast.count({ where: { requestId: created.id } })).toBe(2);
    await request(app).post(`/api/requests/${created.id}/cancel`).set(auth(customer2));
  });
});

describe("resilience", () => {
  it("keeps the request when description conversion fails; providers see the original", async () => {
    groq.failVersions = true;
    const res = await createRequest(customer, { description: "Bathroom ka geyser paani garam nahi kar raha" });
    groq.failVersions = false;
    expect(res.status).toBe(201);
    const row = await prisma.serviceRequest.findUnique({ where: { id: res.body.data.request.id } });
    expect(row.descriptionUrdu).toBeNull();
    expect(row.descriptionRoman).toBeNull();
    const card = (await incoming(P.near.token)).body.data.requests.find((x) => x.requestId === row.id);
    expect(card.description).toBe("Bathroom ka geyser paani garam nahi kar raha");
    await request(app).post(`/api/requests/${row.id}/cancel`).set(auth(customer));
  });

  it("retries requests whose first broadcast did not happen", async () => {
    const created = (await createRequest(customer)).body.data.request;
    // Simulate a failed first broadcast.
    await prisma.requestRecipient.deleteMany({ where: { requestId: created.id } });
    await prisma.requestBroadcast.deleteMany({ where: { requestId: created.id } });
    await prisma.serviceRequest.update({
      where: { id: created.id },
      data: { status: "SUBMITTED", currentRound: 0, searchEndsAt: null, createdAt: new Date(Date.now() - 60000) },
    });
    expect(await retryStaleSubmittedRequests()).toBeGreaterThanOrEqual(1);
    const r = (await getRequest(customer, created.id)).body.data.request;
    expect(r.status).toBe("SEARCHING");
    expect(r.activity.providersNotified).toBe(1);
    await request(app).post(`/api/requests/${created.id}/cancel`).set(auth(customer));
  });
});
