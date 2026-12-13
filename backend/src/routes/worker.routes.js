import { Router } from "express";
import * as workers from "../controllers/worker.controller.js";
import { validate } from "../middleware/validate.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { availabilitySchema } from "../validators/worker.validators.js";
import * as jobs from "../controllers/job.controller.js";
import { singleImage } from "../middleware/upload.js";
import { uploadLimiter } from "../middleware/rateLimiters.js";
import { uuidParam } from "../validators/common.js";
import { inspectionSchema, jobListQuery, jobPhotoParams, paymentSchema, workerLocationSchema } from "../validators/job.validators.js";

import * as penalty from "../controllers/penalty.controller.js";
import { cancelJobSchema } from "../validators/penalty.validators.js";

const router = Router();

router.use(authenticate, authorize("WORKER"));
router.patch("/me/availability", validate(availabilitySchema), workers.setMyAvailability);

// Assigned jobs: one step at a time (only the assigned worker moves the job).
const id = validate(uuidParam, "params");
router.get("/me/jobs", validate(jobListQuery, "query"), jobs.workerList);
router.get("/me/jobs/:id", id, jobs.workerGet);
router.post("/me/jobs/:id/confirm", id, jobs.confirm);
router.post("/me/jobs/:id/on-the-way", id, jobs.onTheWay);
router.post("/me/jobs/:id/location", id, validate(workerLocationSchema), jobs.location);
router.post("/me/jobs/:id/arrived", id, jobs.arrived);
router.post("/me/jobs/:id/cancel", id, validate(cancelJobSchema), penalty.workerCancelJob);
router.post("/me/jobs/:id/inspection", id, validate(inspectionSchema), jobs.inspection);
router.post("/me/jobs/:id/photos", id, uploadLimiter, singleImage, jobs.addPhoto);
router.delete("/me/jobs/:id/photos/:photoId", validate(jobPhotoParams, "params"), jobs.removePhoto);
router.post("/me/jobs/:id/complete", id, jobs.complete);
router.post("/me/jobs/:id/payment", id, validate(paymentSchema), jobs.payment);

export default router;
