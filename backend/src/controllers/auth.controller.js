import * as authService from "../services/auth.service.js";
import { getCurrentUser } from "../services/user.service.js";
import { AUTH_COOKIE } from "../middleware/auth.js";
import { isProduction } from "../config/env.js";
import { sendSuccess } from "../utils/response.js";

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const cookieOptions = { httpOnly: true, secure: isProduction, sameSite: "lax", path: "/" };

function sendSession(res, session, statusCode) {
  res.cookie(AUTH_COOKIE, session.token, { ...cookieOptions, maxAge: SEVEN_DAYS_MS });
  // Token is also returned for API clients (Postman, tests); the web app relies on the httpOnly cookie.
  sendSuccess(res, session, statusCode);
}

export async function startSignup(req, res, next) {
  try {
    sendSuccess(res, await authService.startSignup(req.body), 200);
  } catch (error) {
    next(error);
  }
}

export async function registerCustomer(req, res, next) {
  try {
    sendSession(res, await authService.registerCustomer(req.body), 201);
  } catch (error) {
    next(error);
  }
}

export async function registerProvider(req, res, next) {
  try {
    sendSession(res, await authService.registerProvider(req.body), 201);
  } catch (error) {
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    sendSession(res, await authService.login(req.body), 200);
  } catch (error) {
    next(error);
  }
}

export function logout(_req, res) {
  res.clearCookie(AUTH_COOKIE, cookieOptions);
  sendSuccess(res, null, 200, "Logged out");
}

export async function me(req, res, next) {
  try {
    sendSuccess(res, await getCurrentUser(req.user.id));
  } catch (error) {
    next(error);
  }
}
