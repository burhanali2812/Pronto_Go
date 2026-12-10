import { Router } from "express";
import * as users from "../controllers/user.controller.js";
import { validate } from "../middleware/validate.js";
import { authenticate } from "../middleware/auth.js";
import { authLimiter } from "../middleware/rateLimiters.js";
import { changePasswordSchema, updateMeSchema } from "../validators/user.validators.js";

const router = Router();

router.use(authenticate);
router.patch("/me", validate(updateMeSchema), users.updateMe);
router.post("/me/password", authLimiter, validate(changePasswordSchema), users.changePassword);

export default router;
