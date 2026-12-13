import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import request from "supertest";
import sharp from "sharp";

// External services are mocked: no real Cloudinary uploads or OCR in tests.
const ocrQueue = [];
vi.mock("../src/services/ocr/ocr.service.js", () => ({
  // An entry may be a result, a promise (to control when reading finishes) or a function (e.g. one that throws).
  recognizeText: vi.fn(async () => {
    const next = ocrQueue.shift();
    return typeof next === "function" ? next() : (next ?? { text: "", confidence: 0 });
  }),
  shutdownOcr: vi.fn(),
}));
let uploadCounter = 0;
vi.mock("../src/services/storage/storage.service.js", () => ({
  storePrivateImage: vi.fn(async () => {
    uploadCounter += 1;
    return { publicId: `test/verification/${Date.now()}-${uploadCounter}-${Math.random()}`, version: 1, format: "jpg", resourceType: "image", deliveryType: "authenticated", bytes: 1234, width: 800, height: 500 };
  }),
  deleteStoredImage: vi.fn(async () => {}),
  fetchPrivateImage: vi.fn(async () => ({ contentType: "image/jpeg", buffer: Buffer.from("fake-image-bytes") })),
}));

// Each flow makes many round trips to the remote database.
vi.setConfig({ testTimeout: 180000, hookTimeout: 180000 });

const { createApp } = await import("../src/app.js");
const { prisma } = await import("../src/config/prisma.js");
const { hashPassword } = await import("../src/utils/password.js");
const { cleanupTestUsers, uniqueEmail, uniquePhone } = await import("./helpers.js");

const app = createApp();
const PASSWORD = "Secret#1234";
const auth = (t) => ({ Authorization: `Bearer ${t}` });

const CNIC_TEXT = "PAKISTAN National Identity Card\nName\nMuhammad Ali Khan\nIdentity Number\n35202-1234567-1";
const BILL_TEXT = "IESCO\nNAME & ADDRESS\nMUHAMMAD ALI KHAN\nSHOP NO 12 STREET 5\nG-10 MARKAZ ISLAMABAD";
const ADDRESS = { addressLine: "Shop No 12, Street 5, G-10 Markaz", city: "Islamabad", latitude: 33.6953, longitude: 73.0129 };

let image, categoryId, adminToken, customerToken;

async function registerProvider() {
  const res = await request(app).post("/api/auth/register/provider").send({ fullName: "Muhammad Ali Khan", email: uniqueEmail("vprov"), phone: uniquePhone(), password: PASSWORD });
  return res.body.data.token;
}

async function completeBusiness(token, overrides = {}) {
  return request(app).patch("/api/providers/me").set(auth(token)).send({ businessName: "Ali Electric Works", categoryIds: [categoryId], coverageRadiusKm: 10, ...ADDRESS, ...overrides });
}

async function upload(token, type, ocr) {
  ocrQueue.push(ocr);
  const res = await request(app).post(`/api/providers/me/documents/${type}`).set(auth(token)).attach("file", image, { filename: "doc.jpg", contentType: "image/jpeg" });
  ocrQueue.length = 0; // drop the fake result if the request was rejected before OCR ran
  return res;
}

const me = async (token) => (await request(app).get("/api/providers/me").set(auth(token))).body.data.provider;

// Documents are read in the background after the upload returns; wait until `done(provider)`.
async function waitFor(token, done, what) {
  for (let i = 0; i < 60; i += 1) {
    const provider = await me(token);
    if (done(provider)) return provider;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for ${what}`);
}
const waitForReading = (token) => waitFor(token, (p) => p.documents.every((d) => !d.reading), "documents to be read");

function deferred() {
  let resolve;
  const promise = new Promise((r) => (resolve = r));
  return { promise, resolve };
}

async function readyProvider({ cnicText = CNIC_TEXT, billText = BILL_TEXT, confidence = 85 } = {}) {
  const token = await registerProvider();
  await completeBusiness(token);
  await upload(token, "cnic-front", { text: cnicText, confidence });
  await upload(token, "utility-bill", { text: billText, confidence });
  await waitForReading(token);
  return token;
}

const submit = (token, body = { cnicName: "Muhammad Ali Khan", cnicNumber: "35202-1234567-1" }) =>
  request(app).post("/api/providers/me/verification").set(auth(token)).send(body);

beforeAll(async () => {
  image = await sharp({ create: { width: 800, height: 500, channels: 3, background: "#dfe" } }).jpeg().toBuffer();
  categoryId = (await prisma.serviceCategory.findUnique({ where: { slug: "electrical" } })).id;
  // Remove a CNIC left by an interrupted earlier run so uniqueness tests are deterministic.
  await cleanupTestUsers();

  const adminEmail = uniqueEmail("admin");
  await prisma.user.create({ data: { role: "ADMIN", fullName: "Test Admin", email: adminEmail, passwordHash: await hashPassword(PASSWORD) } });
  adminToken = (await request(app).post("/api/auth/login").send({ identifier: adminEmail, password: PASSWORD })).body.data.token;
  customerToken = (await request(app).post("/api/auth/register/customer").send({ fullName: "Cust", email: uniqueEmail("vcust"), phone: uniquePhone(), password: PASSWORD })).body.data.token;
});

afterAll(async () => {
  await cleanupTestUsers();
  await prisma.$disconnect();
});

describe("business details step", () => {
  it("completes the business step with categories and location", async () => {
    const token = await registerProvider();
    const res = await completeBusiness(token);
    expect(res.status).toBe(200);
    expect(res.body.data.provider.categories.map((c) => c.id)).toEqual([categoryId]);
    expect(res.body.data.provider.setup.businessComplete).toBe(true);
    expect(res.body.data.provider.setup.documentsComplete).toBe(false);
  });

  it("validates categories, radius and coordinates", async () => {
    const token = await registerProvider();
    expect((await completeBusiness(token, { categoryIds: ["00000000-0000-4000-8000-000000000000"] })).status).toBe(400);
    expect((await completeBusiness(token, { categoryIds: [] })).status).toBe(400);
    // At most 5 services per business.
    const six = Array.from({ length: 6 }, (_, i) => `00000000-0000-4000-8000-00000000000${i}`);
    const tooMany = await completeBusiness(token, { categoryIds: six });
    expect(tooMany.status).toBe(400);
    expect(JSON.stringify(tooMany.body.details)).toContain("at most 5");
    expect((await completeBusiness(token, { coverageRadiusKm: 7 })).status).toBe(400);
    expect((await request(app).patch("/api/providers/me").set(auth(token)).send({ latitude: 33.6 })).status).toBe(400);
  });
});

describe("document upload", () => {
  it("rejects non-images even with an image MIME type", async () => {
    const token = await registerProvider();
    const res = await request(app).post("/api/providers/me/documents/cnic-front").set(auth(token)).attach("file", Buffer.from("not really an image"), { filename: "x.jpg", contentType: "image/jpeg" });
    expect(res.status).toBe(400);
  });

  it("rejects tiny images, unknown types and missing files", async () => {
    const token = await registerProvider();
    const tiny = await sharp({ create: { width: 100, height: 100, channels: 3, background: "#fff" } }).png().toBuffer();
    expect((await request(app).post("/api/providers/me/documents/cnic-front").set(auth(token)).attach("file", tiny, { filename: "t.png", contentType: "image/png" })).status).toBe(400);
    expect((await request(app).post("/api/providers/me/documents/passport").set(auth(token)).attach("file", image, "a.jpg")).status).toBe(400);
    expect((await request(app).post("/api/providers/me/documents/cnic-front").set(auth(token))).status).toBe(400);
  });

  it("stores the document and never returns OCR text to the provider", async () => {
    const token = await registerProvider();
    const res = await upload(token, "cnic-front", { text: CNIC_TEXT, confidence: 90 });
    expect(res.status).toBe(201);
    expect(res.body.data.provider.setup.documents.CNIC_FRONT).toBe(true);
    expect(JSON.stringify(res.body)).not.toContain("Identity Number");
  });

  it("customers cannot upload provider documents", async () => {
    expect((await request(app).post("/api/providers/me/documents/cnic-front").set(auth(customerToken)).attach("file", image, "a.jpg")).status).toBe(403);
  });
});

describe("verification submission", () => {
  it("requires the business step and both documents", async () => {
    const token = await registerProvider();
    expect((await submit(token)).status).toBe(400);
    await completeBusiness(token);
    expect((await submit(token)).status).toBe(400);
  });

  it("validates the CNIC number format", async () => {
    const token = await readyProvider();
    expect((await submit(token, { cnicName: "Muhammad Ali Khan", cnicNumber: "12345" })).status).toBe(400);
  });

  it("auto-approves when name, CNIC number and address all match", async () => {
    const token = await readyProvider();
    const res = await submit(token);
    expect(res.status).toBe(200);
    const p = res.body.data.provider;
    expect(p.verificationStatus).toBe("APPROVED");
    expect(p.autoApproved).toBe(true);
    expect(p.setup.complete).toBe(true);
    expect(p.cnicNumberLast4).toBe("5671");
    expect(p.verificationChecks.name).toEqual({ status: "MATCH", detail: "Name matches" });
    expect(JSON.stringify(p)).not.toContain("3520212345671");

    // Verified providers cannot swap documents or move their verified address.
    expect((await upload(token, "cnic-front", { text: CNIC_TEXT, confidence: 90 })).status).toBe(409);
    expect((await request(app).patch("/api/providers/me").set(auth(token)).send({ addressLine: "Somewhere else entirely 99" })).status).toBe(409);
    // Other business details stay editable.
    expect((await request(app).patch("/api/providers/me").set(auth(token)).send({ coverageRadiusKm: 15 })).status).toBe(200);

    await prisma.providerProfile.updateMany({ where: { cnicNumber: "3520212345671" }, data: { cnicNumber: null } });
  });

  it("sends a name mismatch to admin review (PENDING)", async () => {
    const token = await readyProvider();
    const res = await submit(token, { cnicName: "Bilal Ahmed", cnicNumber: "35202-1234567-1" });
    expect(res.body.data.provider.verificationStatus).toBe("PENDING");
    expect(res.body.data.provider.verificationChecks.name.status).toBe("MISMATCH");
    expect(res.body.data.provider.verificationChecks.cnicNumber.status).toBe("MATCH");
    await prisma.providerProfile.updateMany({ where: { cnicNumber: "3520212345671" }, data: { cnicNumber: null } });
  });

  it("treats a blurry photo as unreadable, not approved", async () => {
    const token = await readyProvider({ confidence: 15 });
    const res = await submit(token);
    expect(res.body.data.provider.verificationStatus).toBe("PENDING");
    expect(res.body.data.provider.verificationChecks.address.status).toBe("UNREADABLE");
    await prisma.providerProfile.updateMany({ where: { cnicNumber: "3520212345671" }, data: { cnicNumber: null } });
  });

  it("changing the shop address while PENDING resets the submission", async () => {
    const token = await readyProvider({ billText: "unrelated text about something else" });
    expect((await submit(token)).body.data.provider.verificationStatus).toBe("PENDING");
    const res = await request(app).patch("/api/providers/me").set(auth(token)).send({ addressLine: "Shop 7, Street 3, F-8 Markaz" });
    expect(res.body.data.provider.verificationStatus).toBe("NOT_SUBMITTED");
    expect(res.body.data.provider.setup.submitted).toBe(false);
    await prisma.providerProfile.updateMany({ where: { cnicNumber: "3520212345671" }, data: { cnicNumber: null } });
  });

  it("one CNIC cannot be used by two businesses", async () => {
    const first = await readyProvider();
    expect((await submit(first)).status).toBe(200);
    const second = await readyProvider();
    const res = await submit(second);
    expect(res.status).toBe(409);
    expect(res.body.details[0].field).toBe("cnicNumber");
    await prisma.providerProfile.updateMany({ where: { cnicNumber: "3520212345671" }, data: { cnicNumber: null } });
  });
});

describe("background document reading", () => {
  it("the upload returns before the document is read; the text is saved when reading finishes", async () => {
    const token = await registerProvider();
    await completeBusiness(token);
    const read = deferred();
    const res = await upload(token, "cnic-front", read.promise);
    expect(res.status).toBe(201);
    expect(res.body.data.provider.documents).toEqual([expect.objectContaining({ type: "CNIC_FRONT", reading: true })]);
    expect(res.body.data.provider.setup.documents.CNIC_FRONT).toBe(true);

    read.resolve({ text: CNIC_TEXT, confidence: 88 });
    await waitForReading(token);
    const doc = await prisma.verificationDocument.findFirst({ where: { id: res.body.data.provider.documents[0].id } });
    expect(doc).toMatchObject({ ocrText: CNIC_TEXT, ocrConfidence: 88 });
  });

  it("submitting while documents are being read waits, then approves automatically", async () => {
    const token = await registerProvider();
    await completeBusiness(token);
    await upload(token, "cnic-front", { text: CNIC_TEXT, confidence: 85 });
    const bill = deferred();
    await upload(token, "utility-bill", bill.promise);

    const res = await submit(token);
    expect(res.status).toBe(200);
    const waiting = res.body.data.provider;
    expect(waiting).toMatchObject({ verificationStatus: "PENDING", verificationChecking: true, verificationChecks: null });
    expect(waiting.verificationNote).toMatch(/reading your documents/);
    expect(waiting.setup.submitted).toBe(true);

    bill.resolve({ text: BILL_TEXT, confidence: 85 });
    const done = await waitFor(token, (p) => p.verificationStatus === "APPROVED", "approval");
    expect(done).toMatchObject({ autoApproved: true, verificationChecking: false, cnicNumberLast4: "5671" });
    const note = await prisma.notification.findFirst({ where: { entityId: done.id, type: "VERIFICATION_APPROVED" } });
    expect(note).toMatchObject({ title: "Your business is verified", link: "/provider/setup" });
    await prisma.providerProfile.updateMany({ where: { cnicNumber: "3520212345671" }, data: { cnicNumber: null } });
  });

  it("a document that cannot be read sends the submission to admin review", async () => {
    const token = await registerProvider();
    await completeBusiness(token);
    await upload(token, "cnic-front", { text: CNIC_TEXT, confidence: 85 });
    await upload(token, "utility-bill", () => {
      throw new Error("OCR engine crashed");
    });
    await waitForReading(token);
    const res = await submit(token);
    expect(res.body.data.provider).toMatchObject({ verificationStatus: "PENDING", verificationChecking: false });
    expect(res.body.data.provider.verificationChecks.address.status).not.toBe("MATCH");
    await prisma.providerProfile.updateMany({ where: { cnicNumber: "3520212345671" }, data: { cnicNumber: null } });
  });

  it("a slow read of a replaced photo does not overwrite the new photo's text", async () => {
    const token = await registerProvider();
    await completeBusiness(token);
    const old = deferred();
    await upload(token, "cnic-front", old.promise);
    await upload(token, "cnic-front", { text: "NEW PHOTO TEXT", confidence: 90 });
    await waitForReading(token);
    old.resolve({ text: "OLD PHOTO TEXT", confidence: 50 });
    await new Promise((r) => setTimeout(r, 1500));
    const provider = await me(token);
    const doc = await prisma.verificationDocument.findFirst({ where: { providerId: provider.id, type: "CNIC_FRONT" } });
    expect(doc.ocrText).toBe("NEW PHOTO TEXT");
  });
});

describe("admin review", () => {
  let pendingId, pendingToken;

  beforeAll(async () => {
    pendingToken = await readyProvider();
    const res = await submit(pendingToken, { cnicName: "Someone Different", cnicNumber: "35202-7654321-9" });
    pendingId = res.body.data.provider.id;
  });

  it("only admins can use admin endpoints", async () => {
    expect((await request(app).get("/api/admin/providers").set(auth(customerToken))).status).toBe(403);
    expect((await request(app).get("/api/admin/providers").set(auth(pendingToken))).status).toBe(403);
  });

  it("lists pending providers with check results", async () => {
    const res = await request(app).get("/api/admin/providers?status=PENDING&pageSize=50").set(auth(adminToken));
    expect(res.status).toBe(200);
    const item = res.body.data.items.find((p) => p.id === pendingId);
    expect(item).toBeTruthy();
    expect(item.verificationChecks.checks.name.status).toBe("MISMATCH");
  });

  it("shows full details including OCR text and full CNIC to admin", async () => {
    const res = await request(app).get(`/api/admin/providers/${pendingId}`).set(auth(adminToken));
    expect(res.status).toBe(200);
    expect(res.body.data.provider.cnicNumber).toBe("3520276543219");
    expect(res.body.data.provider.documents.find((d) => d.type === "CNIC_FRONT").ocrText).toContain("Identity Number");
  });

  it("rejection needs a reason; approve works; revoke takes provider offline", async () => {
    expect((await request(app).post(`/api/admin/providers/${pendingId}/reject`).set(auth(adminToken)).send({ reason: "" })).status).toBe(400);

    const approved = await request(app).post(`/api/admin/providers/${pendingId}/approve`).set(auth(adminToken));
    expect(approved.status).toBe(200);
    expect(approved.body.data.provider.verificationStatus).toBe("APPROVED");
    expect(approved.body.data.provider.autoApproved).toBe(false);

    await prisma.providerProfile.update({ where: { id: pendingId }, data: { isOnline: true } });
    const revoked = await request(app).post(`/api/admin/providers/${pendingId}/reject`).set(auth(adminToken)).send({ reason: "CNIC photo does not match the account holder." });
    expect(revoked.body.data.provider.verificationStatus).toBe("REJECTED");
    expect(revoked.body.data.provider.isOnline).toBe(false);

    const me = await request(app).get("/api/providers/me").set(auth(pendingToken));
    expect(me.body.data.provider.verificationNote).toBe("CNIC photo does not match the account holder.");
  });

  it("cannot approve a provider who has not submitted", async () => {
    const token = await registerProvider();
    const me = await request(app).get("/api/providers/me").set(auth(token));
    expect((await request(app).post(`/api/admin/providers/${me.body.data.provider.id}/approve`).set(auth(adminToken))).status).toBe(400);
  });
});

describe("document file access", () => {
  let docUrl, ownerToken;

  beforeAll(async () => {
    ownerToken = await registerProvider();
    const res = await upload(ownerToken, "cnic-front", { text: CNIC_TEXT, confidence: 90 });
    docUrl = res.body.data.provider.documents[0].fileUrl;
  });

  it("owner and admin can view; other providers get 404; customers 403; guests 401", async () => {
    const owner = await request(app).get(docUrl).set(auth(ownerToken));
    expect(owner.status).toBe(200);
    expect(owner.headers["cache-control"]).toContain("no-store");
    expect((await request(app).get(docUrl).set(auth(adminToken))).status).toBe(200);
    expect((await request(app).get(docUrl).set(auth(await registerProvider()))).status).toBe(404);
    expect((await request(app).get(docUrl).set(auth(customerToken))).status).toBe(403);
    expect((await request(app).get(docUrl)).status).toBe(401);
  });
});
