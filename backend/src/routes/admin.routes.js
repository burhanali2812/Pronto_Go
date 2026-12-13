import { Router } from "express";
import * as admin from "../controllers/admin.controller.js";
import { validate } from "../middleware/validate.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { uuidParam } from "../validators/common.js";
import { listProvidersQuery, rejectProviderSchema } from "../validators/admin.validators.js";

import * as penalty from "../controllers/penalty.controller.js";
import {
  closeReportSchema,
  manualPenaltySchema,
  penaltyListQuery,
  penaltySettingsSchema,
  reportListQuery,
  settlePenaltySchema,
} from "../validators/penalty.validators.js";

const router = Router();

router.use(authenticate, authorize("ADMIN"));
router.get("/providers", validate(listProvidersQuery, "query"), admin.listProviders);
router.get("/providers/:id", validate(uuidParam, "params"), admin.getProvider);
router.post("/providers/:id/approve", validate(uuidParam, "params"), admin.approveProvider);
router.post("/providers/:id/reject", validate(uuidParam, "params"), validate(rejectProviderSchema), admin.rejectProvider);


// Penalties (decision 2026-12-13)
const byId = validate(uuidParam, "params");
router.get("/penalty-settings", penalty.getSettings);
router.put("/penalty-settings", validate(penaltySettingsSchema), penalty.updateSettings);
router.get("/penalties", validate(penaltyListQuery, "query"), penalty.listPenalties);
router.post("/providers/:id/penalties", byId, validate(manualPenaltySchema), penalty.addPenalty);
router.post("/providers/:id/lift-suspension", byId, penalty.liftSuspension);
router.post("/penalties/:id/paid", byId, validate(settlePenaltySchema), penalty.markPaid);
router.post("/penalties/:id/waive", byId, validate(settlePenaltySchema), penalty.waive);

// Customer reports
router.get("/reports", validate(reportListQuery, "query"), penalty.listReports);
router.get("/reports/:id", byId, penalty.getReport);
router.post("/reports/:id/close", byId, validate(closeReportSchema), penalty.closeReport);

export default router;
