import { pingDatabase } from "../repositories/health.repository.js";
import { sendSuccess } from "../utils/response.js";
import { httpError } from "../utils/httpError.js";

export function getHealth(_req, res) {
  sendSuccess(res, { status: "ok", time: new Date().toISOString() });
}

export async function getDatabaseHealth(_req, res, next) {
  try {
    await pingDatabase();
    sendSuccess(res, { database: "connected" });
  } catch (error) {
    console.error("Database health check failed:", error.message);
    next(httpError(503, "Database unavailable"));
  }
}
