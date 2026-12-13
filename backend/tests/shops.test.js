import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import request from "supertest";

vi.setConfig({ testTimeout: 120000, hookTimeout: 300000 });

const { createApp } = await import("../src/app.js");
const { prisma } = await import("../src/config/prisma.js");
const { cleanupTestUsers, uniqueEmail, uniquePhone } = await import("./helpers.js");
const { hashPassword } = await import("../src/utils/password.js");

const app = createApp();
const PASSWORD = "Secret#1234";
const auth = (t) => ({ Authorization: `Bearer ${t}` });

let customer, other, customerId, plumbing, passwordHash;
const shops = []; // approved shop ids, in creation order
let pendingShop;

async function makeShop(name, verificationStatus = "APPROVED") {
  const user = await prisma.user.create({
    data: {
      role: "PROVIDER",
      fullName: `Owner ${name}`,
      email: uniqueEmail(`shop-${name.toLowerCase()}`),
      passwordHash,
      providerProfile: {
        create: {
          businessName: `${name} Shop`,
          city: "Quetta",
          addressLine: "Main Bazaar",
          latitude: 30.18,
          longitude: 66.99,
          coverageRadiusKm: 10,
          verificationStatus,
          categories: { create: [{ categoryId: plumbing }] },
        },
      },
    },
    include: { providerProfile: true },
  });
  return user.providerProfile.id;
}

const view = (token, id) => request(app).get(`/api/shops/${id}`).set(auth(token));
const recent = async (token) => (await request(app).get("/api/shops/recent").set(auth(token))).body.data.shops.map((s) => s.id);

// Visits are recorded in the background so the shop page is not slowed down; wait for the row.
async function waitForVisit(providerId, after) {
  for (let i = 0; i < 40; i += 1) {
    const row = await prisma.recentShopView.findUnique({ where: { userId_providerId: { userId: customerId, providerId } } });
    if (row && row.viewedAt >= after) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("visit was not recorded");
}

async function visit(id) {
  const at = new Date(Date.now() - 1000);
  expect((await view(customer, id)).status).toBe(200);
  await waitForVisit(id, at);
}

beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD);
  plumbing = (await prisma.serviceCategory.findUnique({ where: { slug: "plumbing" } })).id;
  const reg = await request(app).post("/api/auth/register/customer").send({ fullName: "Shop Visitor", email: uniqueEmail("visitor"), phone: uniquePhone(), password: PASSWORD });
  customer = reg.body.data.token;
  customerId = reg.body.data.user.id;
  other = (await request(app).post("/api/auth/register/customer").send({ fullName: "Other Visitor", email: uniqueEmail("visitor2"), phone: uniquePhone(), password: PASSWORD })).body.data.token;
  for (const name of ["One", "Two", "Three", "Four", "Five"]) shops.push(await makeShop(name));
  pendingShop = await makeShop("Pending", "PENDING");
});

afterAll(async () => {
  await cleanupTestUsers();
  await prisma.$disconnect();
});

describe("recently visited shops", () => {
  it("starts empty", async () => {
    expect(await recent(customer)).toEqual([]);
  });

  it("shows the last 4 shops opened, newest first", async () => {
    for (const id of shops) await visit(id);
    expect(await recent(customer)).toEqual([shops[4], shops[3], shops[2], shops[1]]);
  });

  it("moves a shop back to the front when it is opened again", async () => {
    await visit(shops[0]);
    expect(await recent(customer)).toEqual([shops[0], shops[4], shops[3], shops[2]]);
  });

  it("does not record shops that are not visible, and is private to each customer", async () => {
    expect((await view(customer, pendingShop)).status).toBe(404);
    expect(await prisma.recentShopView.count({ where: { providerId: pendingShop } })).toBe(0);
    expect(await recent(other)).toEqual([]);
  });

  it("skips a shop that is no longer approved", async () => {
    await prisma.providerProfile.update({ where: { id: shops[4] }, data: { verificationStatus: "REJECTED" } });
    expect(await recent(customer)).toEqual([shops[0], shops[3], shops[2], shops[1]]);
  });

  it("is for customers only", async () => {
    const provider = await prisma.providerProfile.findUnique({ where: { id: shops[0] }, include: { user: true } });
    const login = await request(app).post("/api/auth/login").send({ identifier: provider.user.email, password: PASSWORD });
    expect((await request(app).get("/api/shops/recent").set(auth(login.body.data.token))).status).toBe(403);
  });
});
