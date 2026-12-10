import { Router } from "express";
import * as admin from "../controllers/admin.controller.js";
import { validate } from "../middleware/validate.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { uuidParam } from "../validators/common.js";
import { listProvidersQuery, rejectProviderSchema } from "../validators/admin.validators.js";

const router = Router();

router.use(authenticate, authorize("ADMIN"));
router.get("/providers", validate(listProvidersQuery, "query"), admin.listProviders);
router.get("/providers/:id", validate(uuidParam, "params"), admin.getProvider);
router.post("/providers/:id/approve", validate(uuidParam, "params"), admin.approveProvider);
router.post("/providers/:id/reject", validate(uuidParam, "params"), validate(rejectProviderSchema), admin.rejectProvider);

export default router;
