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
    .send({ fullName: "Test Customer", email: uniqueEmail("cust"), phone: uniquePhone(), password: PASSWORD, ...overrides });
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
    await registerCustomer({ email });
    const user = await prisma.user.findUnique({ where: { email } });
    expect(user.passwordHash).toMatch(/^\$2b\$12\$/);
    expect(user.passwordHash).not.toContain(PASSWORD);
  });

  it("saves both email and mobile number, normalising the number", async () => {
    const local = uniquePhone();
    const email = uniqueEmail("both");
    const res = await registerCustomer({ email, phone: `${local.slice(0, 4)}-${local.slice(4)}` });
    expect(res.status).toBe(201);
    expect(res.body.data.user.phone).toBe(`+92${local.slice(1)}`);
    expect(res.body.data.user.email).toBe(email);
  });

  it("lower-cases an email contact", async () => {
    const email = uniqueEmail("case").replace("case", "CASE");
    const res = await registerCustomer({ email });
    expect(res.status).toBe(201);
    expect(res.body.data.user.email).toBe(email.toLowerCase());
  });

  it("rejects a role supplied by the client", async () => {
    const res = await registerCustomer({ role: "ADMIN" });
    // .strict() rejects unknown fields outright
    expect(res.status).toBe(400);
  });

  it("requires both email and mobile number", async () => {
    const fields = (res) => res.body.details.map((d) => d.field);
    expect(fields(await registerCustomer({ email: undefined }))).toContain("email");
    expect(fields(await registerCustomer({ phone: undefined }))).toContain("phone");
    expect(fields(await registerCustomer({ contact: uniqueEmail("old") }))).toEqual(expect.arrayContaining([""])); // old single field is unknown
  });

  it("checks every field: name letters only, valid email and phone, password with a letter and a number", async () => {
    const fieldError = async (overrides, field) => {
      const res = await registerCustomer(overrides);
      expect(res.status).toBe(400);
      return res.body.details.find((d) => d.field === field)?.message;
    };
    expect(await fieldError({ fullName: "Ali 2" }, "fullName")).toBe("Use English letters and spaces only");
    expect(await fieldError({ fullName: "M. Ali" }, "fullName")).toBe("Use English letters and spaces only");
    expect(await fieldError({ fullName: "Al" }, "fullName")).toMatch(/at least 3/);
    expect(await fieldError({ phone: "12345" }, "phone")).toMatch(/11-digit/);
    expect(await fieldError({ email: "not-an-email@" }, "email")).toMatch(/valid email/);
    expect(await fieldError({ password: "short1" }, "password")).toMatch(/at least 8/);
    expect(await fieldError({ password: "onlyletters" }, "password")).toMatch(/letter and one number/);

    const spaced = await registerCustomer({ fullName: "  Sara   Khan  " });
    expect(spaced.status).toBe(201);
    expect(spaced.body.data.user.fullName).toBe("Sara Khan");
  });

  it("rejects a duplicate email or mobile number with 409 on the right field", async () => {
    const email = uniqueEmail("dup");
    const phone = uniquePhone();
    expect((await registerCustomer({ email, phone })).status).toBe(201);
    const sameEmail = await registerCustomer({ email });
    expect(sameEmail.status).toBe(409);
    expect(sameEmail.body.details[0].field).toBe("email");
    const samePhone = await registerCustomer({ phone });
    expect(samePhone.status).toBe(409);
    expect(samePhone.body.details[0].field).toBe("phone");
  });

  it("send-code checks the details first (codes are switched off in tests)", async () => {
    const body = { fullName: "Code Tester", email: uniqueEmail("code"), phone: uniquePhone(), password: PASSWORD };
    const res = await request(app).post("/api/auth/register/send-code").send(body);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ email: body.email, codeRequired: false });
    expect((await request(app).post("/api/auth/register/send-code").send({ ...body, fullName: "Ali 2" })).status).toBe(400);
    const email = uniqueEmail("taken");
    await registerCustomer({ email });
    expect((await request(app).post("/api/auth/register/send-code").send({ ...body, email })).status).toBe(409);
    expect(await prisma.user.count({ where: { email: body.email } })).toBe(0); // no account until the code step
  });

  it("registers a provider with an empty NOT_SUBMITTED profile", async () => {
    const res = await request(app)
      .post("/api/auth/register/provider")
      .send({ fullName: "Test Owner", email: uniqueEmail("prov"), phone: uniquePhone(), password: PASSWORD });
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
    await registerCustomer({ email, phone });

    const byEmail = await request(app).post("/api/auth/login").send({ identifier: email.toUpperCase(), password: PASSWORD });
    expect(byEmail.status).toBe(200);
    expect(byEmail.body.data.user.email).toBe(email);

    const byPhone = await request(app).post("/api/auth/login").send({ identifier: phone, password: PASSWORD });
    expect(byPhone.status).toBe(200);
    expect(byPhone.body.data.user.phone).toBe(`+92${phone.slice(1)}`);
  });

  it("returns the same 401 message for wrong password and unknown account", async () => {
    const email = uniqueEmail("wrong");
    await registerCustomer({ email });
    const wrongPassword = await request(app).post("/api/auth/login").send({ identifier: email, password: "nope-nope" });
    const unknown = await request(app).post("/api/auth/login").send({ identifier: uniqueEmail("ghost"), password: PASSWORD });
    expect(wrongPassword.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrongPassword.body.message).toBe(unknown.body.message);
  });

  it("blocks suspended accounts", async () => {
    const email = uniqueEmail("susp");
    await registerCustomer({ email });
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
    await agent.post("/api/auth/register/customer").send({ fullName: "Cookie User", email: uniqueEmail("cookie"), phone: uniquePhone(), password: PASSWORD });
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
