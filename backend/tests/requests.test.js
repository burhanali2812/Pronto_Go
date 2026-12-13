import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import request from "supertest";
import sharp from "sharp";

vi.setConfig({ testTimeout: 120000, hookTimeout: 120000 });

let counter = 0;
vi.mock("../src/services/storage/storage.service.js", () => ({
  storePrivateImage: vi.fn(async () => {
    counter += 1;
    return { publicId: `test/requests/${Date.now()}-${counter}-${Math.random()}`, version: 1, format: "jpg", resourceType: "image", deliveryType: "authenticated", bytes: 999, width: 800, height: 600 };
  }),
  deleteStoredImage: vi.fn(async () => {}),
  fetchPrivateImage: vi.fn(async () => ({ contentType: "image/jpeg", buffer: Buffer.from("img") })),
}));

// `versions`: what the combined Urdu + Roman Urdu call returns for voice (null = the fixed request text below).
const groq = { configured: true, transcript: "", urdu: "", failTranscribe: false, versions: null, failVersions: false };
const REQUEST_VERSIONS = { urdu: "کچن سنک کے نیچے پائپ سے پانی لیک ہو رہا ہے", roman: "Kitchen sink ke neeche pipe se paani leak ho raha hai" };
vi.mock("../src/services/speech/groq.service.js", () => ({
  isConfigured: () => groq.configured,
  transcribeAudio: vi.fn(async () => {
    if (groq.failTranscribe) throw new Error("upstream down");
    return groq.transcript;
  }),
  rewriteInUrduScript: vi.fn(async () => groq.urdu),
  describeInUrduAndRoman: vi.fn(async () => {
    if (groq.failVersions) throw new Error("upstream down");
    return groq.versions ?? REQUEST_VERSIONS;
  }),
}));

const { createApp } = await import("../src/app.js");
const { prisma } = await import("../src/config/prisma.js");
const { cleanupTestUsers, uniqueEmail, uniquePhone } = await import("./helpers.js");
const { isUrduScriptOnly } = await import("../src/services/speech/speech.service.js");
const { cleanupOrphanImages } = await import("../src/services/request.service.js");

const app = createApp();
const PASSWORD = "Secret#1234";
const auth = (t) => ({ Authorization: `Bearer ${t}` });
let customer, other, providerToken, adminToken, plumbing, leakingPipe, electrical, image;

const LOCATION = { addressLine: "House 4, Street 9, G-10/2", city: "Islamabad", latitude: 33.68, longitude: 73.01 };

async function register(path, prefix) {
  const res = await request(app).post(`/api/auth/register/${path}`).send({ fullName: "Request Tester", email: uniqueEmail(prefix), phone: uniquePhone(), password: PASSWORD });
  return res.body.data.token;
}

function uploadImage(token) {
  return request(app).post("/api/requests/images").set(auth(token)).attach("file", image, { filename: "p.jpg", contentType: "image/jpeg" });
}

function body(overrides = {}) {
  return {
    categoryId: plumbing,
    serviceId: leakingPipe,
    description: "Kitchen sink ke neeche pipe se paani leak ho raha hai",
    location: LOCATION,
    radiusKm: 5,
    responseWindowMinutes: 10,
    preferredTime: "ASAP",
    imageIds: [],
    ...overrides,
  };
}

const createRequest = (token, overrides) => request(app).post("/api/requests").set(auth(token)).send(body(overrides));

beforeAll(async () => {
  image = await sharp({ create: { width: 800, height: 600, channels: 3, background: "#cde" } }).jpeg().toBuffer();
  const cats = await prisma.serviceCategory.findMany({ where: { slug: { in: ["plumbing", "electrical"] } }, include: { services: true } });
  const p = cats.find((c) => c.slug === "plumbing");
  plumbing = p.id;
  leakingPipe = p.services.find((s) => s.name === "Leaking pipe").id;
  electrical = cats.find((c) => c.slug === "electrical").id;
  customer = await register("customer", "rcust");
  other = await register("customer", "rother");
  providerToken = await register("provider", "rprov");
  const { hashPassword } = await import("../src/utils/password.js");
  const adminEmail = uniqueEmail("radmin");
  await prisma.user.create({ data: { role: "ADMIN", fullName: "Admin", email: adminEmail, passwordHash: await hashPassword(PASSWORD) } });
  adminToken = (await request(app).post("/api/auth/login").send({ identifier: adminEmail, password: PASSWORD })).body.data.token;
});

afterAll(async () => {
  await cleanupTestUsers();
  await prisma.$disconnect();
});

describe("request options", () => {
  it("returns configurable options with a minimum 5-minute response window", async () => {
    const res = await request(app).get("/api/requests/options").set(auth(customer));
    expect(res.status).toBe(200);
    const o = res.body.data.options;
    expect(Math.min(...o.responseWindowOptions)).toBe(5);
    expect(o.defaultResponseWindow).toBe(10);
    expect(o.voiceEnabled).toBe(true);
  });

  it("is customer-only", async () => {
    expect((await request(app).get("/api/requests/options").set(auth(providerToken))).status).toBe(403);
  });
});

describe("problem photos", () => {
  it("uploads, previews for the owner only, and can be removed before submission", async () => {
    const up = await uploadImage(customer);
    expect(up.status).toBe(201);
    const { id, url } = up.body.data.image;
    expect((await request(app).get(url).set(auth(customer))).status).toBe(200);
    expect((await request(app).get(url).set(auth(other))).status).toBe(404);
    expect((await request(app).get(url).set(auth(providerToken))).status).toBe(404);
    expect((await request(app).get(url).set(auth(adminToken))).status).toBe(200);
    expect((await request(app).delete(`/api/requests/images/${id}`).set(auth(other))).status).toBe(404);
    expect((await request(app).delete(`/api/requests/images/${id}`).set(auth(customer))).status).toBe(200);
    expect((await request(app).get(url).set(auth(customer))).status).toBe(404);
  });

  it("rejects non-images", async () => {
    const res = await request(app).post("/api/requests/images").set(auth(customer)).attach("file", Buffer.from("nope"), { filename: "x.png", contentType: "image/png" });
    expect(res.status).toBe(400);
  });

  it("cleans up photos never attached to a request", async () => {
    const up = await uploadImage(customer);
    await prisma.requestImage.update({ where: { id: up.body.data.image.id }, data: { createdAt: new Date(Date.now() - 48 * 3600000) } });
    expect(await cleanupOrphanImages()).toBeGreaterThanOrEqual(1);
    expect(await prisma.requestImage.findUnique({ where: { id: up.body.data.image.id } })).toBeNull();
  });
});

describe("creating requests", () => {
  it("creates a request with photos and the location snapshot", async () => {
    const a = (await uploadImage(customer)).body.data.image.id;
    const b = (await uploadImage(customer)).body.data.image.id;
    const res = await createRequest(customer, { imageIds: [b, a], usedVoice: true });
    expect(res.status).toBe(201);
    const r = res.body.data.request;
    expect(r.status).toBe("SEARCHING"); // broadcast immediately (no providers in this test area)
    expect(r.service.name).toBe("Leaking pipe");
    expect(r.images.map((i) => i.id)).toEqual([b, a]);
    expect(r.location.addressLine).toBe(LOCATION.addressLine);
    expect(r.usedVoice).toBe(true);

    // Attached photos cannot be deleted or reused.
    expect((await request(app).delete(`/api/requests/images/${a}`).set(auth(customer))).status).toBe(409);
    expect((await createRequest(customer, { imageIds: [a] })).status).toBe(400);
    await prisma.serviceRequest.update({ where: { id: r.id }, data: { status: "CANCELLED" } });
  });

  it("cannot attach another customer's photo", async () => {
    const theirs = (await uploadImage(other)).body.data.image.id;
    const res = await createRequest(customer, { imageIds: [theirs] });
    expect(res.status).toBe(400);
    expect(await prisma.serviceRequest.count({ where: { customer: { email: { contains: "rcust" } }, status: { in: ["SUBMITTED", "SEARCHING"] } } })).toBe(0);
  });

  it("enforces the response window, radius and photo limits", async () => {
    expect((await createRequest(customer, { responseWindowMinutes: 3 })).status).toBe(400);
    expect((await createRequest(customer, { responseWindowMinutes: 45 })).status).toBe(400);
    expect((await createRequest(customer, { radiusKm: 7 })).status).toBe(400);
    const six = Array.from({ length: 6 }, () => crypto.randomUUID());
    expect((await createRequest(customer, { imageIds: six })).status).toBe(400);
  });

  it("validates description, category and problem type", async () => {
    expect((await createRequest(customer, { description: "leak" })).status).toBe(400);
    expect((await createRequest(customer, { categoryId: crypto.randomUUID() })).status).toBe(400);
    // Problem type from a different category
    expect((await createRequest(customer, { categoryId: electrical })).status).toBe(400);
    // "Other" problem type is allowed
    const ok = await createRequest(customer, { serviceId: null });
    expect(ok.status).toBe(201);
    await prisma.serviceRequest.update({ where: { id: ok.body.data.request.id }, data: { status: "CANCELLED" } });
  });

  it("validates scheduled time", async () => {
    expect((await createRequest(customer, { preferredTime: "SCHEDULED" })).status).toBe(400);
    expect((await createRequest(customer, { preferredTime: "SCHEDULED", preferredAt: new Date(Date.now() + 5 * 60000).toISOString() })).status).toBe(400);
    expect((await createRequest(customer, { preferredTime: "SCHEDULED", preferredAt: new Date(Date.now() + 30 * 86400000).toISOString() })).status).toBe(400);
    const ok = await createRequest(customer, { preferredTime: "SCHEDULED", preferredAt: new Date(Date.now() + 2 * 86400000).toISOString() });
    expect(ok.status).toBe(201);
    expect(ok.body.data.request.preferredAt).toBeTruthy();
    await prisma.serviceRequest.update({ where: { id: ok.body.data.request.id }, data: { status: "CANCELLED" } });
  });

  it("can save the location as an address", async () => {
    const res = await createRequest(customer, { location: { ...LOCATION, saveAsLabel: "Home" } });
    expect(res.status).toBe(201);
    const addresses = await request(app).get("/api/addresses").set(auth(customer));
    expect(addresses.body.data.addresses.some((a) => a.label === "Home" && a.isDefault)).toBe(true);
    await prisma.serviceRequest.update({ where: { id: res.body.data.request.id }, data: { status: "CANCELLED" } });
  });

  it("limits a customer to 3 active requests, counting waiting and in-progress ones", async () => {
    const options = async () => (await request(app).get("/api/requests/options").set(auth(customer))).body.data.options;
    const before = await options();
    expect(before.maxActiveRequests).toBe(3);
    expect(before.activeRequests).toBe(0);

    const ids = [];
    for (let i = 0; i < 3; i += 1) ids.push((await createRequest(customer)).body.data.request.id);
    expect((await options()).activeRequests).toBe(3);
    expect((await createRequest(customer)).status).toBe(409);

    // Accepted (worker assigned / working) still holds a slot.
    await prisma.serviceRequest.update({ where: { id: ids[1] }, data: { status: "ACCEPTED" } });
    expect((await createRequest(customer)).status).toBe(409);

    // An expired request (no response in time) moves to Past and frees its slot...
    await prisma.serviceRequest.update({ where: { id: ids[0] }, data: { status: "NO_RESPONSE", searchEndsAt: null } });
    const fourth = await createRequest(customer);
    expect(fourth.status).toBe(201);
    ids.push(fourth.body.data.request.id);
    expect((await options()).activeRequests).toBe(3);
    // ...but searching again makes it active, so it needs a free slot.
    const again = await request(app).post(`/api/requests/${ids[0]}/expand`).set(auth(customer)).send({ radiusKm: 10 });
    expect(again.status).toBe(409);
    expect(again.body.message).toMatch(/3 active requests/);
    // An expired request can be cancelled.
    const cancelled = await request(app).post(`/api/requests/${ids[0]}/cancel`).set(auth(customer));
    expect(cancelled.body.data.request.status).toBe("CANCELLED");

    // A finished request frees its slot.
    await prisma.serviceRequest.update({ where: { id: ids[2] }, data: { status: "COMPLETED" } });
    const fifth = await createRequest(customer);
    expect(fifth.status).toBe(201);
    ids.push(fifth.body.data.request.id);
    await prisma.serviceRequest.updateMany({ where: { id: { in: ids } }, data: { status: "CANCELLED" } });
  });

  it("providers cannot create requests; unknown fields rejected", async () => {
    expect((await createRequest(providerToken)).status).toBe(403);
    expect((await createRequest(customer, { status: "ACCEPTED" })).status).toBe(400);
  });
});

describe("viewing and cancelling", () => {
  it("lists, shows and cancels only my own requests", async () => {
    const created = (await createRequest(customer)).body.data.request;
    const list = await request(app).get("/api/requests").set(auth(customer));
    expect(list.body.data.requests[0].id).toBe(created.id);
    expect((await request(app).get(`/api/requests/${created.id}`).set(auth(other))).status).toBe(404);
    expect((await request(app).post(`/api/requests/${created.id}/cancel`).set(auth(other))).status).toBe(404);

    const cancelled = await request(app).post(`/api/requests/${created.id}/cancel`).set(auth(customer));
    expect(cancelled.body.data.request.status).toBe("CANCELLED");
    expect((await request(app).post(`/api/requests/${created.id}/cancel`).set(auth(customer))).status).toBe(409);
  });
});

describe("voice transcription", () => {
  const audio = Buffer.alloc(4000, 1);
  const send = (token = customer) =>
    request(app).post("/api/speech/transcribe").set(auth(token)).attach("audio", audio, { filename: "v.webm", contentType: "audio/webm" });

  it("detects text that is Urdu script only", () => {
    expect(isUrduScriptOnly("اے سی ٹھنڈا نہیں کر رہا")).toBe(true);
    expect(isUrduScriptOnly("एसी ठंडा नहीं")).toBe(false);
    expect(isUrduScriptOnly("AC cooling nahi kar raha")).toBe(false);
    expect(isUrduScriptOnly("اے سی AC")).toBe(false);
  });

  it("returns Urdu speech as-is with a Roman Urdu copy, and never submits a request", async () => {
    groq.transcript = "اے سی چل رہا ہے لیکن کولنگ نہیں کر رہا";
    groq.versions = { urdu: "اے سی چل رہا ہے مگر کولنگ نہیں", roman: "AC chal raha hai lekin cooling nahi kar raha" };
    const before = await prisma.serviceRequest.count();
    const res = await send();
    expect(res.status).toBe(200);
    expect(res.body.data.text).toBe("اے سی چل رہا ہے لیکن کولنگ نہیں کر رہا"); // the customer's own words are kept
    expect(res.body.data.roman).toBe("AC chal raha hai lekin cooling nahi kar raha");
    expect(res.body.data.converted).toBe(false);
    expect(await prisma.serviceRequest.count()).toBe(before);
  });

  it("rewrites English or Hindi-script speech in Urdu script and adds Roman Urdu", async () => {
    groq.transcript = "My AC is not cooling";
    groq.versions = { urdu: "میرا اے سی ٹھنڈک نہیں دے رہا", roman: "Mera AC thandak nahi de raha" };
    const res = await send();
    expect(res.body.data.text).toBe("میرا اے سی ٹھنڈک نہیں دے رہا");
    expect(res.body.data.roman).toBe("Mera AC thandak nahi de raha");
    expect(res.body.data.converted).toBe(true);
  });

  it("falls back to Urdu only when the Roman Urdu step fails", async () => {
    groq.transcript = "My AC is not cooling";
    groq.failVersions = true;
    groq.urdu = "میرا اے سی ٹھنڈک نہیں دے رہا";
    const res = await send();
    expect(res.body.data.text).toBe("میرا اے سی ٹھنڈک نہیں دے رہا");
    expect(res.body.data.roman).toBe("");
    expect(res.body.data.converted).toBe(true);
    groq.failVersions = false;
  });

  it("keeps the original if no rewrite is Urdu script", async () => {
    groq.transcript = "Paani leak ho raha hai";
    groq.versions = { urdu: "Paani leak", roman: "Paani leak" };
    groq.urdu = "Paani leak";
    const res = await send();
    expect(res.status).toBe(200);
    expect(res.body.data.text).toBe("Paani leak ho raha hai");
    expect(res.body.data.roman).toBe("");
    expect(res.body.data.converted).toBe(false);
    groq.versions = null;
  });

  it("handles empty speech, upstream failure, missing config and bad files", async () => {
    groq.transcript = " . ";
    expect((await send()).status).toBe(422);
    groq.failTranscribe = true;
    expect((await send()).status).toBe(502);
    groq.failTranscribe = false;
    groq.configured = false;
    expect((await send()).status).toBe(503);
    groq.configured = true;
    const bad = await request(app).post("/api/speech/transcribe").set(auth(customer)).attach("audio", audio, { filename: "v.txt", contentType: "text/plain" });
    expect(bad.status).toBe(400);
    const empty = await request(app).post("/api/speech/transcribe").set(auth(customer)).attach("audio", Buffer.alloc(10), { filename: "v.webm", contentType: "audio/webm" });
    expect(empty.status).toBe(400);
  });

  it("is customer-only", async () => {
    expect((await send(providerToken)).status).toBe(403);
  });
});
