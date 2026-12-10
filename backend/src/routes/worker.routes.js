import { Router } from "express";
import * as workers from "../controllers/worker.controller.js";
import { validate } from "../middleware/validate.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { availabilitySchema } from "../validators/worker.validators.js";

const router = Router();

router.use(authenticate, authorize("WORKER"));
router.patch("/me/availability", validate(availabilitySchema), workers.setMyAvailability);

export default router;
