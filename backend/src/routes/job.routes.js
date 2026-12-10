import { Router } from "express";
import * as jobs from "../controllers/job.controller.js";
import { validate } from "../middleware/validate.js";
import { authenticate } from "../middleware/auth.js";
import { uuidParam } from "../validators/common.js";

const router = Router();

// Completion photo: the job's customer, provider, assigned worker, or an admin.
router.get("/photos/:id/file", authenticate, validate(uuidParam, "params"), jobs.photoFile);

export default router;
