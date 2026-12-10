import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/config/prisma.js";
import { cleanupTestUsers, uniqueEmail } from "./helpers.js";

const app = createApp();
const PASSWORD = "Secret#1234";
let customer, otherCustomer, provider;

async function register(path, extra = {}) {
  const res = await request(app)
    .post(`/api/auth/register/${path}`)
    .send({ fullName: "Profile Tester", email: uniqueEmail(path), password: PASSWORD, ...extra });
  return { token: res.body.data.token, user: res.body.data.user };
}
const auth = (t) => ({ Authorization: `Bearer ${t}` });
const home = { label: "Home", addressLine: "House 1, Street 2, F-10", city: "Islamabad", latitude: 33.69, longitude: 73.01 };

beforeAll(async () => {
  customer = await register("customer");
  otherCustomer = await register("customer");
  provider = await register("provider", { businessName: "Profile Test Co" });
});

afterAll(async () => {
  await cleanupTestUsers();
  await prisma.$disconnect();
});

describe("user profile", () => {
  it("updates name and phone", async () => {
    const res = await request(app).patch("/api/users/me").set(auth(customer.token)).send({ fullName: "New Name", phone: "0399 7654321" });
    expect(res.status).toBe(200);
    expect(res.body.data.user.fullName).toBe("New Name");
    expect(res.body.data.user.phone).toBe("+923997654321");
  });

  it("refuses an email already used by another account", async () => {
    const res = await request(app).patch("/api/users/me").set(auth(customer.token)).send({ email: otherCustomer.user.email });
    expect(res.status).toBe(409);
  });

  it("cannot change role through profile update", async () => {
    const res = await request(app).patch("/api/users/me").set(auth(customer.token)).send({ role: "ADMIN" });
    expect(res.status).toBe(400);
  });

  it("changes password only with the correct current password", async () => {
    const bad = await request(app).post("/api/users/me/password").set(auth(customer.token)).send({ currentPassword: "wrong-pass", newPassword: "Another#123" });
    expect(bad.status).toBe(400);
    const ok = await request(app).post("/api/users/me/password").set(auth(customer.token)).send({ currentPassword: PASSWORD, newPassword: "Another#123" });
    expect(ok.status).toBe(200);
    const login = await request(app).post("/api/auth/login").send({ identifier: customer.user.email, password: "Another#123" });
    expect(login.status).toBe(200);
  });
});

describe("addresses", () => {
  it("first address becomes default; only one default at a time", async () => {
    const a = await request(app).post("/api/addresses").set(auth(customer.token)).send(home);
    expect(a.status).toBe(201);
    expect(a.body.data.address.isDefault).toBe(true);

    const b = await request(app).post("/api/addresses").set(auth(customer.token)).send({ ...home, label: "Office", isDefault: true });
    expect(b.body.data.address.isDefault).toBe(true);

    const list = await request(app).get("/api/addresses").set(auth(customer.token));
    expect(list.body.data.addresses.filter((x) => x.isDefault)).toHaveLength(1);
    expect(list.body.data.addresses[0].label).toBe("Office");
  });

  it("deleting the default promotes another address", async () => {
    const list = await request(app).get("/api/addresses").set(auth(customer.token));
    const def = list.body.data.addresses.find((x) => x.isDefault);
    expect((await request(app).delete(`/api/addresses/${def.id}`).set(auth(customer.token))).status).toBe(200);
    const after = await request(app).get("/api/addresses").set(auth(customer.token));
    expect(after.body.data.addresses).toHaveLength(1);
    expect(after.body.data.addresses[0].isDefault).toBe(true);
  });

  it("another customer cannot read, edit or delete my address", async () => {
    const mine = (await request(app).get("/api/addresses").set(auth(customer.token))).body.data.addresses[0];
    const theirs = await request(app).get("/api/addresses").set(auth(otherCustomer.token));
    expect(theirs.body.data.addresses).toHaveLength(0);
    expect((await request(app).patch(`/api/addresses/${mine.id}`).set(auth(otherCustomer.token)).send({ label: "Hacked" })).status).toBe(404);
    expect((await request(app).delete(`/api/addresses/${mine.id}`).set(auth(otherCustomer.token))).status).toBe(404);
  });

  it("validates coordinates and ids", async () => {
    expect((await request(app).post("/api/addresses").set(auth(customer.token)).send({ ...home, latitude: 200 })).status).toBe(400);
    expect((await request(app).delete("/api/addresses/not-a-uuid").set(auth(customer.token))).status).toBe(400);
  });

  it("providers cannot use customer address endpoints", async () => {
    expect((await request(app).get("/api/addresses").set(auth(provider.token))).status).toBe(403);
  });
});

describe("provider profile", () => {
  it("provider can read and update business details", async () => {
    const res = await request(app).patch("/api/providers/me").set(auth(provider.token)).send({ description: "We fix pipes.", city: "Islamabad" });
    expect(res.status).toBe(200);
    expect(res.body.data.provider.description).toBe("We fix pipes.");
  });

  it("provider cannot set its own verification status", async () => {
    const res = await request(app).patch("/api/providers/me").set(auth(provider.token)).send({ verificationStatus: "APPROVED" });
    expect(res.status).toBe(400);
  });

  it("customers cannot access provider endpoints", async () => {
    expect((await request(app).get("/api/providers/me").set(auth(customer.token))).status).toBe(403);
  });
});

describe("categories", () => {
  it("lists the 18 active categories publicly, in order, with problem types", async () => {
    const res = await request(app).get("/api/categories");
    expect(res.status).toBe(200);
    const cats = res.body.data.categories;
    expect(cats).toHaveLength(18);
    expect(cats[0].name).toBe("Motorcycle");
    expect(cats.find((c) => c.slug === "plumbing").services.map((s) => s.name)).toContain("Leaking pipe");
  });
});
