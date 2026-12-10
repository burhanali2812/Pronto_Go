import { describe, it, expect, afterAll } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import { createApp } from "../src/app.js";
import { prisma } from "../src/config/prisma.js";
import { cleanupTestUsers, uniqueEmail, uniquePhone } from "./helpers.js";

const app = createApp();
const PASSWORD = "Secret#1234";

afterAll(async () => {
  await cleanupTestUsers();
  await prisma.$disconnect();
});

function registerCustomer(overrides = {}) {
  return request(app)
    .post("/api/auth/register/customer")
    .send({ fullName: "Test Customer", contact: uniqueEmail("cust"), password: PASSWORD, ...overrides });
}

describe("registration", () => {
  it("registers a customer, sets an httpOnly cookie and hides the password hash", async () => {
    const res = await registerCustomer();
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe("CUSTOMER");
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toContain("$2b$");
    const cookie = res.headers["set-cookie"].join(";");
    expect(cookie).toContain("pg_token=");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
  });

  it("stores the password as a bcrypt hash", async () => {
    const email = uniqueEmail("hash");
    await registerCustomer({ contact: email });
    const user = await prisma.user.findUnique({ where: { email } });
    expect(user.passwordHash).toMatch(/^\$2b\$12\$/);
    expect(user.passwordHash).not.toContain(PASSWORD);
  });

  it("accepts a phone number as the contact and normalises it", async () => {
    const local = uniquePhone();
    const res = await registerCustomer({ contact: `${local.slice(0, 4)}-${local.slice(4)}` });
    expect(res.status).toBe(201);
    expect(res.body.data.user.phone).toBe(`+92${local.slice(1)}`);
    expect(res.body.data.user.email).toBeNull();
  });

  it("lower-cases an email contact", async () => {
    const email = uniqueEmail("case").replace("case", "CASE");
    const res = await registerCustomer({ contact: email });
    expect(res.status).toBe(201);
    expect(res.body.data.user.email).toBe(email.toLowerCase());
  });

  it("rejects a role supplied by the client", async () => {
    const res = await registerCustomer({ role: "ADMIN" });
    // .strict() rejects unknown fields outright
    expect(res.status).toBe(400);
  });

  it("requires a contact", async () => {
    const res = await request(app).post("/api/auth/register/customer").send({ fullName: "No Contact", password: PASSWORD });
    expect(res.status).toBe(400);
  });

  it("rejects short passwords and invalid phones", async () => {
    expect((await registerCustomer({ password: "short" })).status).toBe(400);
    expect((await registerCustomer({ contact: "12345" })).status).toBe(400);
    expect((await registerCustomer({ contact: "not-an-email@" })).status).toBe(400);
  });

  it("rejects a duplicate email with 409", async () => {
    const email = uniqueEmail("dup");
    expect((await registerCustomer({ contact: email })).status).toBe(201);
    const res = await registerCustomer({ contact: email });
    expect(res.status).toBe(409);
  });

  it("registers a provider with only 3 fields and an empty NOT_SUBMITTED profile", async () => {
    const res = await request(app)
      .post("/api/auth/register/provider")
      .send({ fullName: "Test Owner", contact: uniqueEmail("prov"), password: PASSWORD });
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe("PROVIDER");
    const me = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${res.body.data.token}`);
    expect(me.body.data.provider.businessName).toBeNull();
    expect(me.body.data.provider.verificationStatus).toBe("NOT_SUBMITTED");
    expect(me.body.data.provider.setup.businessComplete).toBe(false);
  });
});

describe("login", () => {
  it("logs in with email or phone", async () => {
    const email = uniqueEmail("login");
    const phone = uniquePhone();
    await registerCustomer({ contact: email });
    await registerCustomer({ contact: phone });

    const byEmail = await request(app).post("/api/auth/login").send({ identifier: email.toUpperCase(), password: PASSWORD });
    expect(byEmail.status).toBe(200);
    expect(byEmail.body.data.user.email).toBe(email);

    const byPhone = await request(app).post("/api/auth/login").send({ identifier: phone, password: PASSWORD });
    expect(byPhone.status).toBe(200);
    expect(byPhone.body.data.user.phone).toBe(`+92${phone.slice(1)}`);
  });

  it("returns the same 401 message for wrong password and unknown account", async () => {
    const email = uniqueEmail("wrong");
    await registerCustomer({ contact: email });
    const wrongPassword = await request(app).post("/api/auth/login").send({ identifier: email, password: "nope-nope" });
    const unknown = await request(app).post("/api/auth/login").send({ identifier: uniqueEmail("ghost"), password: PASSWORD });
    expect(wrongPassword.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrongPassword.body.message).toBe(unknown.body.message);
  });

  it("blocks suspended accounts", async () => {
    const email = uniqueEmail("susp");
    await registerCustomer({ contact: email });
    await prisma.user.update({ where: { email }, data: { status: "SUSPENDED" } });
    const res = await request(app).post("/api/auth/login").send({ identifier: email, password: PASSWORD });
    expect(res.status).toBe(403);
  });
});

describe("protected routes and JWT", () => {
  it("rejects requests without a token", async () => {
    expect((await request(app).get("/api/auth/me")).status).toBe(401);
  });

  it("accepts the session cookie", async () => {
    const agent = request.agent(app);
    await agent.post("/api/auth/register/customer").send({ fullName: "Cookie User", contact: uniqueEmail("cookie"), password: PASSWORD });
    const me = await agent.get("/api/auth/me");
    expect(me.status).toBe(200);
    expect(me.body.data.user.fullName).toBe("Cookie User");
  });

  it("rejects tampered, wrongly-signed and expired tokens", async () => {
    const { body } = await registerCustomer();
    const token = body.data.token;
    const tampered = token.slice(0, -2) + (token.endsWith("aa") ? "bb" : "aa");
    const wrongKey = jwt.sign({ role: "ADMIN" }, "attacker-key", { subject: body.data.user.id });
    const expired = jwt.sign({ role: "CUSTOMER" }, process.env.JWT_SECRET, { subject: body.data.user.id, expiresIn: -10 });
    const none = jwt.sign({ role: "ADMIN" }, null, { subject: body.data.user.id, algorithm: "none" });

    for (const t of [tampered, wrongKey, expired, none]) {
      const res = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${t}`);
      expect(res.status).toBe(401);
    }
  });

  it("uses the database role, not the role inside the token", async () => {
    const { body } = await registerCustomer();
    // Validly signed token that claims PROVIDER for a CUSTOMER account
    const forged = jwt.sign({ role: "PROVIDER" }, process.env.JWT_SECRET, { subject: body.data.user.id });
    const res = await request(app).get("/api/providers/me").set("Authorization", `Bearer ${forged}`);
    expect(res.status).toBe(403);
  });

  it("logout clears the cookie", async () => {
    const res = await request(app).post("/api/auth/logout");
    expect(res.status).toBe(200);
    expect(res.headers["set-cookie"].join(";")).toMatch(/pg_token=;/);
  });
});
