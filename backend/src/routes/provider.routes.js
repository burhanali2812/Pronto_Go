import { Router } from "express";
import * as providers from "../controllers/provider.controller.js";
import * as workers from "../controllers/worker.controller.js";
import { validate } from "../middleware/validate.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { singleImage } from "../middleware/upload.js";
import { uploadLimiter } from "../middleware/rateLimiters.js";
import { documentTypeParam, preferencesSchema, submitVerificationSchema, updateProviderBusinessSchema } from "../validators/provider.validators.js";
import { availabilitySchema, createWorkerSchema, onlineSchema, updateWorkerSchema } from "../validators/worker.validators.js";
import { uuidParam } from "../validators/common.js";
import { reserveWorkerSchema, submitOfferSchema } from "../validators/offer.validators.js";
import * as jobs from "../controllers/job.controller.js";
import { jobListQuery } from "../validators/job.validators.js";
import * as shops from "../controllers/shop.controller.js";
import { createCatalogItemSchema, updateCatalogItemSchema } from "../validators/shop.validators.js";

import * as penalty from "../controllers/penalty.controller.js";
import { cancelJobSchema } from "../validators/penalty.validators.js";

const router = Router();

router.use(authenticate, authorize("PROVIDER"));
router.get("/me", providers.getMe);
router.patch("/me", validate(updateProviderBusinessSchema), providers.updateMe);
router.post("/me/documents/:type", uploadLimiter, validate(documentTypeParam, "params"), singleImage, providers.uploadDocument);
router.post("/me/verification", uploadLimiter, validate(submitVerificationSchema), providers.submitVerification);
router.patch("/me/online", validate(onlineSchema), providers.setOnline);
router.patch("/me/preferences", validate(preferencesSchema), providers.updatePreferences);

// Incoming broadcast requests (respond/skip in Phase 7)
router.get("/me/requests", providers.listIncomingRequests);
router.get("/me/requests/:id", validate(uuidParam, "params"), providers.getIncomingRequest);

// Responding: reserve a worker → send offer (59-second customer timer) → withdraw; or skip.
const requestId = validate(uuidParam, "params");
router.get("/me/requests/:id/workers", requestId, providers.listRequestWorkers);
router.post("/me/requests/:id/reservation", requestId, validate(reserveWorkerSchema), providers.reserveWorker);
router.delete("/me/requests/:id/reservation", requestId, providers.cancelReservation);
router.post("/me/requests/:id/offer", requestId, validate(submitOfferSchema), providers.submitOffer);
router.post("/me/requests/:id/offer/withdraw", requestId, providers.withdrawOffer);
router.post("/me/requests/:id/skip", requestId, providers.skipRequest);

// Jobs (view only: the worker moves the job, the customer approves prices)
router.get("/me/jobs", validate(jobListQuery, "query"), jobs.providerList);
router.get("/me/jobs/:id", requestId, jobs.providerGet);
router.post("/me/jobs/:id/cancel", requestId, validate(cancelJobSchema), penalty.providerCancelJob);

// Penalties and dues
router.get("/me/penalties", penalty.myPenalties);

// Shop catalog (About text is edited with PATCH /me description)
const itemId = validate(uuidParam, "params");
router.get("/me/shop", shops.myCatalog);
router.post("/me/shop/items", validate(createCatalogItemSchema), shops.addItem);
router.patch("/me/shop/items/:id", itemId, validate(updateCatalogItemSchema), shops.editItem);
router.delete("/me/shop/items/:id", itemId, shops.removeItem);
router.put("/me/shop/items/:id/image", itemId, uploadLimiter, singleImage, shops.setItemImage);
router.delete("/me/shop/items/:id/image", itemId, shops.removeItemImage);

// Worker management (always scoped to the signed-in provider)
const workerId = validate(uuidParam, "params");
router.get("/me/workers", workers.list);
router.post("/me/workers", validate(createWorkerSchema), workers.create);
router.get("/me/workers/:id", workerId, workers.get);
router.patch("/me/workers/:id", workerId, validate(updateWorkerSchema), workers.update);
router.patch("/me/workers/:id/availability", workerId, validate(availabilitySchema), workers.setAvailability);
router.post("/me/workers/:id/deactivate", workerId, workers.deactivate);
router.post("/me/workers/:id/reactivate", workerId, workers.reactivate);
router.post("/me/workers/:id/reset-password", workerId, workers.resetPassword);

export default router;
