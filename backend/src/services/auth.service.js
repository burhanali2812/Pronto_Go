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

async function assertIdentifiersAvailable({ email, phone }) {
  if (email && (await findUserByEmail(email))) throw httpError(409, "An account with this email already exists");
  if (phone && (await findUserByPhone(phone))) throw httpError(409, "An account with this phone number already exists");
}

function buildSession(user) {
  return { user: toPublicUser(user), token: signAccessToken(user) };
}

export async function registerCustomer({ fullName, email, phone, password }) {
  await assertIdentifiersAvailable({ email, phone });
  const user = await createCustomerUser({ fullName, email, phone, passwordHash: await hashPassword(password) });
  return buildSession(user);
}

export async function registerProvider({ fullName, email, phone, password, businessName }) {
  await assertIdentifiersAvailable({ email, phone });
  const user = await createProviderUser({
    fullName,
    email,
    phone,
    businessName,
    passwordHash: await hashPassword(password),
  });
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
