import { isProduction } from "../config/env.js";
import { httpError } from "../utils/httpError.js";

export function notFound(req, _res, next) {
  next(httpError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || err.status || 500;
  let message = err.expose ? err.message : "Something went wrong. Please try again.";

  // Malformed JSON body
  if (err.type === "entity.parse.failed") {
    statusCode = 400;
    message = "Invalid JSON body";
  }

  // Unique constraint race (e.g. two registrations with the same email at once)
  if (err.code === "P2002") {
    statusCode = 409;
    message = "This record already exists";
  }

  if (statusCode >= 500) console.error(err);

  const body = { success: false, message };
  if (err.details) body.details = err.details;
  if (!isProduction && statusCode >= 500) body.debug = err.message;

  res.status(statusCode).json(body);
}
