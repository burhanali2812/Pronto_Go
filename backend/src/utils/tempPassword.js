import { randomInt } from "node:crypto";

// Easy to read aloud and type: 4 letters + 4 digits, no look-alike characters (I, O, 0, 1).
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ";
const DIGITS = "23456789";

export function generateTemporaryPassword() {
  let out = "";
  for (let i = 0; i < 4; i += 1) out += LETTERS[randomInt(LETTERS.length)];
  for (let i = 0; i < 4; i += 1) out += DIGITS[randomInt(DIGITS.length)];
  return out;
}
