// Email code (OTP) at sign-up, sent and checked by Supabase Auth (decision 2026-12-13).
// Only the code is handled by Supabase; ProntoGo accounts, passwords and sessions stay in our own
// users table and JWT. Uses the Supabase Auth REST API directly (no extra package).
import { env, isProduction } from "../../config/env.js";
import { httpError } from "../../utils/httpError.js";

const baseUrl = env.SUPABASE_URL?.replace(/\/$/, "");
const TIMEOUT_MS = 15000;

// Off in tests and in development without the Supabase settings (sign-up then works without a code).
export function isEmailOtpEnabled() {
  return Boolean(baseUrl && env.SUPABASE_ANON_KEY) && env.NODE_ENV !== "test";
}

// In production, sign-up must not silently skip the email check.
function assertConfigured() {
  if (!isEmailOtpEnabled() && isProduction) {
    throw httpError(503, "Sign-up is temporarily unavailable. Please try again later.");
  }
}

async function callSupabase(path, body) {
  let response;
  try {
    response = await fetch(`${baseUrl}/auth/v1/${path}`, {
      method: "POST",
      headers: { apikey: env.SUPABASE_ANON_KEY, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    console.error(`Supabase ${path} failed:`, error.message);
    throw httpError(503, "We could not reach the email service. Please try again.");
  }
  if (response.ok) return;
  const detail = await response.json().catch(() => ({}));
  const code = detail.error_code || detail.code || "";
  if (response.status === 429 || code === "over_email_send_rate_limit") {
    throw httpError(429, "Too many codes were sent. Please wait a minute and try again.");
  }
  if (path === "verify") {
    throw httpError(400, "This code is wrong or has expired. Check the email or send a new code.", [
      { field: "code", message: "Wrong or expired code" },
    ]);
  }
  console.error(`Supabase ${path} returned ${response.status}:`, code || detail.msg || detail.message || "");
  throw httpError(503, "We could not send the code. Please try again.");
}

// Sends a sign-up code to the email address.
export async function sendSignupCode(email) {
  assertConfigured();
  if (!isEmailOtpEnabled()) return { sent: false };
  await callSupabase("otp", { email, create_user: true });
  return { sent: true };
}

// Throws 400 if the code is wrong or expired. Does nothing when codes are switched off (dev/test).
export async function verifySignupCode(email, code) {
  assertConfigured();
  if (!isEmailOtpEnabled()) return;
  if (!code) throw httpError(400, "Enter the code we emailed you", [{ field: "code", message: "Enter the code we emailed you" }]);
  await callSupabase("verify", { type: "email", email, token: code });
}
