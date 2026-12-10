import axios from "axios";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  timeout: 15000,
  withCredentials: true, // session is an httpOnly cookie set by the backend
  headers: { "Content-Type": "application/json" },
});

// Returns the server's safe error message, or a generic fallback.
export function getErrorMessage(error) {
  if (!error?.response) return "Cannot reach the server. Check your connection and try again.";
  return error.response.data?.message || "Something went wrong. Please try again.";
}

// Maps backend validation details to { fieldName: message }.
export function getFieldErrors(error) {
  const details = error?.response?.data?.details;
  if (!Array.isArray(details)) return {};
  return Object.fromEntries(details.filter((d) => d.field).map((d) => [d.field, d.message]));
}
