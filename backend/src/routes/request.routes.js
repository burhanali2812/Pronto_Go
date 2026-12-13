import { Router } from "express";
import * as requests from "../controllers/request.controller.js";
import { validate } from "../middleware/validate.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { singleImage } from "../middleware/upload.js";
import { uploadLimiter } from "../middleware/rateLimiters.js";
import { cancelRequestSchema, combinableQuerySchema, createRequestSchema, expandRequestSchema, offerParams } from "../validators/request.validators.js";
import { uuidParam } from "../validators/common.js";
import { priceDecisionSchema } from "../validators/job.validators.js";
import * as jobs from "../controllers/job.controller.js";

import * as penalty from "../controllers/penalty.controller.js";
import { reportJobSchema } from "../validators/penalty.validators.js";

const router = Router();
const id = validate(uuidParam, "params");

router.use(authenticate);

// Image file: uploader, admin, or a provider the request was broadcast to.
router.get("/images/:id/file", id, requests.imageFile);

router.use(authorize("CUSTOMER"));
router.get("/options", requests.options);
router.get("/combinable", validate(combinableQuerySchema, "query"), requests.combinable);
router.post("/images", uploadLimiter, singleImage, requests.uploadImage);
router.delete("/images/:id", id, requests.deleteImage);
router.get("/", requests.list);
router.post("/", validate(createRequestSchema), requests.create);
router.get("/:id", id, requests.get);
router.post("/:id/expand", id, validate(expandRequestSchema), requests.expand);
router.post("/:id/cancel", id, validate(cancelRequestSchema), requests.cancel);
router.post("/:id/report", id, validate(reportJobSchema), penalty.reportJob);
router.post("/:id/offers/:offerId/accept", validate(offerParams, "params"), requests.acceptOffer);
router.post("/:id/offers/:offerId/reject", validate(offerParams, "params"), requests.rejectOffer);
router.post("/:id/price-decision", id, validate(priceDecisionSchema), jobs.decidePrice);

export default router;
