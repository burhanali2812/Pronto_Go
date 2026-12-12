// Pakistani mobile numbers are typed and shown as 11 digits starting with 03 (e.g. 03001234567).
// The API stores them as +923001234567.
export const PHONE_PLACEHOLDER = "03001234567";
export const PHONE_HINT = "11 digits, starting with 03";
export const PHONE_ERROR = "Enter an 11-digit mobile number starting with 03, e.g. 03001234567";

// +923001234567 -> 03001234567 (anything else is returned unchanged).
export function formatPhone(phone) {
  if (!phone) return "";
  return phone.startsWith("+92") ? `0${phone.slice(3)}` : phone;
}

// Keeps only digits, at most 11, while the user types.
export function phoneInput(value) {
  return value.replace(/\D/g, "").slice(0, 11);
}

export function isValidPhone(value) {
  return /^03\d{9}$/.test(value);
}

// For "email or phone" fields: anything without "@" is treated as a phone number.
export function contactError(value) {
  const v = value.trim();
  if (!v) return "Enter your email or phone number";
  if (v.includes("@")) return /^\S+@\S+\.\S+$/.test(v) ? "" : "Enter a valid email address";
  return isValidPhone(v.replace(/[\s-]/g, "")) ? "" : PHONE_ERROR;
}

// Props shared by every phone-only input.
export const phoneFieldProps = {
  type: "tel",
  inputMode: "numeric",
  autoComplete: "tel",
  maxLength: 11,
  placeholder: PHONE_PLACEHOLDER,
};
