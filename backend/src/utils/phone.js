// Normalises Pakistani mobile numbers to E.164 (+923XXXXXXXXX).
// Accepts: 03001234567, 3001234567, 923001234567, +923001234567, with spaces/dashes.
// Returns null when the input is not a valid Pakistani mobile number.
export function normalizePhone(input) {
  if (typeof input !== "string") return null;
  const digits = input.replace(/[\s\-()]/g, "").replace(/^\+/, "");
  let national;
  if (/^03\d{9}$/.test(digits)) national = digits.slice(1);
  else if (/^3\d{9}$/.test(digits)) national = digits;
  else if (/^923\d{9}$/.test(digits)) national = digits.slice(2);
  else return null;
  return `+92${national}`;
}
