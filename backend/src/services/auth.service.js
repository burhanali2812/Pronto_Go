import {
  createCustomerUser,
  createProviderUser,
  findUserByEmail,
  findUserByPhone,
  touchLastLogin,
} from "../repositories/user.repository.js";
import { hashPassword, verifyPassword } from "../utils/password.js";
import { signAccessToken } from "../utils/jwt.js";
import { normalizePhone } from "../utils/phone.js";
import { httpError } from "../utils/httpError.js";
import { toPublicUser } from "../utils/serializers.js";
import { sendSignupCode, verifySignupCode } from "./auth/emailOtp.service.js";

async function assertIdentifiersAvailable({ email, phone }) {
  const taken = [];
  if (email && (await findUserByEmail(email))) taken.push({ field: "email", message: "An account with this email already exists" });
  if (phone && (await findUserByPhone(phone))) taken.push({ field: "phone", message: "An account with this mobile number already exists" });
  if (taken.length) throw httpError(409, taken[0].message, taken);
}

// Sign-up step 1: details are valid and free → email a code. codeRequired is false only in dev/tests.
export async function startSignup({ email, phone }) {
  await assertIdentifiersAvailable({ email, phone });
  const { sent } = await sendSignupCode(email);
  return { email, codeRequired: sent };
}

function buildSession(user) {
  return { user: toPublicUser(user), token: signAccessToken(user) };
}

// Sign-up step 2: the emailed code is checked before the account is created.
export async function registerCustomer({ fullName, email, phone, password, code }) {
  await assertIdentifiersAvailable({ email, phone });
  await verifySignupCode(email, code);
  const user = await createCustomerUser({ fullName, email, phone, passwordHash: await hashPassword(password) });
  return buildSession(user);
}

export async function registerProvider({ fullName, email, phone, password, code }) {
  await assertIdentifiersAvailable({ email, phone });
  await verifySignupCode(email, code);
  const user = await createProviderUser({ fullName, email, phone, passwordHash: await hashPassword(password) });
  return buildSession(user);
}

// Identifier may be an email or a phone number.
export async function login({ identifier, password }) {
  const isEmail = identifier.includes("@");
  const phone = isEmail ? null : normalizePhone(identifier);
  const user = isEmail
    ? await findUserByEmail(identifier.toLowerCase())
    : phone
      ? await findUserByPhone(phone)
      : null;

  // Always run bcrypt so response time does not reveal whether the account exists.
  const valid = await verifyPassword(password, user?.passwordHash);
  if (!user || !valid) throw httpError(401, "Incorrect email/phone or password");
  if (user.status !== "ACTIVE") throw httpError(403, "This account is suspended. Please contact support.");

  await touchLastLogin(user.id);
  return buildSession(user);
}
