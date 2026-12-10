import { Router } from "express";
import { streamFile } from "../controllers/document.controller.js";
import { validate } from "../middleware/validate.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { uuidParam } from "../validators/common.js";

const router = Router();

// Ownership is checked in the service (admin, or the provider who owns the document).
router.get("/:id/file", authenticate, authorize("ADMIN", "PROVIDER"), validate(uuidParam, "params"), streamFile);

export default router;
