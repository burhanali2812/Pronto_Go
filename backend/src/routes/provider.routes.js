import { Router } from "express";
import * as providers from "../controllers/provider.controller.js";
import { validate } from "../middleware/validate.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { updateProviderProfileSchema } from "../validators/provider.validators.js";

const router = Router();

router.use(authenticate, authorize("PROVIDER"));
router.get("/me", providers.getMe);
router.patch("/me", validate(updateProviderProfileSchema), providers.updateMe);

export default router;
