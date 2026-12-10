import axios from "axios";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  timeout: 15000,
  headers: { "Content-Type": "application/json" },
});

// Returns the server's safe error message, or a generic fallback.
export function getErrorMessage(error) {
  return error?.response?.data?.message || "Something went wrong. Please try again.";
}
