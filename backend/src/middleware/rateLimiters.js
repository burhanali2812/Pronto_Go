import rateLimit from "express-rate-limit";
import { env } from "../config/env.js";

const base = {
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip: () => env.NODE_ENV === "test",
  message: { success: false, message: "Too many attempts. Please wait a few minutes and try again." },
};

// Login / registration: slows down password guessing.
export const authLimiter = rateLimit({ ...base, windowMs: 15 * 60 * 1000, limit: 20 });

// Uploads + OCR are CPU-heavy; limit per IP.
export const uploadLimiter = rateLimit({ ...base, windowMs: 15 * 60 * 1000, limit: 30 });

// Each transcription costs an external API call.
export const speechLimiter = rateLimit({ ...base, windowMs: 15 * 60 * 1000, limit: 20 });
