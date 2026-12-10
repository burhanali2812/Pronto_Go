import { Router } from "express";
import * as auth from "../controllers/auth.controller.js";
import { validate } from "../middleware/validate.js";
import { authenticate } from "../middleware/auth.js";
import { authLimiter } from "../middleware/rateLimiters.js";
import { loginSchema, registerCustomerSchema, registerProviderSchema } from "../validators/auth.validators.js";

const router = Router();

// Workers are created by their provider (Phase 4); admins are seeded. Neither self-registers.
router.post("/register/customer", authLimiter, validate(registerCustomerSchema), auth.registerCustomer);
router.post("/register/provider", authLimiter, validate(registerProviderSchema), auth.registerProvider);
router.post("/login", authLimiter, validate(loginSchema), auth.login);
router.post("/logout", auth.logout);
router.get("/me", authenticate, auth.me);

export default router;
