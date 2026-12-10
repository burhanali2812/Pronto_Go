import { verifyAccessToken } from "../utils/jwt.js";
import { findUserById } from "../repositories/user.repository.js";
import { httpError } from "../utils/httpError.js";

export const AUTH_COOKIE = "pg_token";

function readToken(req) {
  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) return header.slice(7);
  return req.cookies?.[AUTH_COOKIE];
}

// Verifies the JWT, then reloads the user so suspended accounts and role changes take effect immediately.
export async function authenticate(req, _res, next) {
  try {
    const payload = verifyAccessToken(readToken(req));
    if (!payload?.sub) return next(httpError(401, "Please log in to continue"));

    const user = await findUserById(payload.sub);
    if (!user) return next(httpError(401, "Please log in to continue"));
    if (user.status !== "ACTIVE") return next(httpError(403, "This account is suspended. Please contact support."));

    req.user = { id: user.id, role: user.role };
    next();
  } catch (error) {
    next(error);
  }
}

// Use after authenticate. Role always comes from the database, never from the client.
export function authorize(...roles) {
  return (req, _res, next) => {
    if (!req.user) return next(httpError(401, "Please log in to continue"));
    if (!roles.includes(req.user.role)) return next(httpError(403, "You do not have permission to do this"));
    next();
  };
}
