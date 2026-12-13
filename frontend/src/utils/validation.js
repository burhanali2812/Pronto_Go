// Same rules as the server (backend validators). Each returns "" when the value is fine.
import { PHONE_ERROR, isValidPhone } from "./phone.js";

const NAME_PATTERN = /^[A-Za-z]+( [A-Za-z]+)*$/;

// English letters and single spaces, 3–60 characters.
export function nameError(value) {
  const name = value.trim().replace(/\s+/g, " ");
  if (!name) return "Enter your full name";
  if (!NAME_PATTERN.test(name)) return "Use English letters and spaces only";
  if (name.length < 3) return "Name must be at least 3 letters";
  if (name.length > 60) return "Name must be 60 characters or fewer";
  return "";
}

export function emailError(value) {
  const email = value.trim();
  if (!email) return "Enter your email address";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Enter a valid email address, e.g. ali@gmail.com";
  return "";
}

export function phoneError(value) {
  const phone = value.replace(/[\s-]/g, "");
  if (!phone) return "Enter your mobile number";
  return isValidPhone(phone) ? "" : PHONE_ERROR;
}

export function newPasswordError(value) {
  if (value.length < 8) return "Use at least 8 characters";
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) return "Use at least one letter and one number";
  return "";
}
