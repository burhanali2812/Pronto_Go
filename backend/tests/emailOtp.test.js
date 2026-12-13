import { describe, it, expect, vi, beforeEach, afterAll } from "vitest";

// Supabase is faked: no real emails. Settings as in production-like use (codes switched on).
vi.mock("../src/config/env.js", () => ({
  env: { NODE_ENV: "development", SUPABASE_URL: "https://example-project.supabase.co/", SUPABASE_ANON_KEY: "anon-key" },
  isProduction: false,
}));

const { sendSignupCode, verifySignupCode, isEmailOtpEnabled } = await import("../src/services/auth/emailOtp.service.js");

const fetchMock = vi.fn();
const reply = (status, body = {}) => fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }));

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterAll(() => vi.unstubAllGlobals());

describe("email code (Supabase Auth OTP)", () => {
  it("is switched on when the Supabase settings are present", () => {
    expect(isEmailOtpEnabled()).toBe(true);
  });

  it("asks Supabase to email a code, with the anon key", async () => {
    reply(200);
    expect(await sendSignupCode("ali@gmail.com")).toEqual({ sent: true });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://example-project.supabase.co/auth/v1/otp");
    expect(init.headers.apikey).toBe("anon-key");
    expect(JSON.parse(init.body)).toEqual({ email: "ali@gmail.com", create_user: true });
  });

  it("turns Supabase's rate limit into a friendly 429", async () => {
    reply(429, { error_code: "over_email_send_rate_limit" });
    await expect(sendSignupCode("ali@gmail.com")).rejects.toMatchObject({ statusCode: 429 });
  });

  it("checks a code and rejects a wrong or expired one on the code field", async () => {
    reply(200, { access_token: "ignored" });
    await expect(verifySignupCode("ali@gmail.com", "123456")).resolves.toBeUndefined();
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ type: "email", email: "ali@gmail.com", token: "123456" });

    reply(403, { error_code: "otp_expired" });
    await expect(verifySignupCode("ali@gmail.com", "654321")).rejects.toMatchObject({ statusCode: 400, details: [{ field: "code" }] });
  });

  it("requires a code when codes are on, without calling Supabase", async () => {
    await expect(verifySignupCode("ali@gmail.com", undefined)).rejects.toMatchObject({ statusCode: 400 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reports an unreachable email service as 503", async () => {
    fetchMock.mockRejectedValueOnce(new Error("network down"));
    await expect(sendSignupCode("ali@gmail.com")).rejects.toMatchObject({ statusCode: 503 });
  });
});
