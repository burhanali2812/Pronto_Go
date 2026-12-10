import bcrypt from "bcrypt";

const SALT_ROUNDS = 12;
// Used when no user matches, so login takes similar time either way (limits account enumeration).
const DUMMY_HASH = bcrypt.hashSync("prontogo-timing-equaliser", SALT_ROUNDS);

export function hashPassword(plain) {
  return bcrypt.hash(plain, SALT_ROUNDS);
}

export async function verifyPassword(plain, hash) {
  return bcrypt.compare(plain, hash || DUMMY_HASH);
}
