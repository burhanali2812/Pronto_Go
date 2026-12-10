import { Router } from "express";
import * as providers from "../controllers/provider.controller.js";
import { validate } from "../middleware/validate.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { singleImage } from "../middleware/upload.js";
import { uploadLimiter } from "../middleware/rateLimiters.js";
import { documentTypeParam, submitVerificationSchema, updateProviderBusinessSchema } from "../validators/provider.validators.js";

const router = Router();

router.use(authenticate, authorize("PROVIDER"));
router.get("/me", providers.getMe);
router.patch("/me", validate(updateProviderBusinessSchema), providers.updateMe);
router.post("/me/documents/:type", uploadLimiter, validate(documentTypeParam, "params"), singleImage, providers.uploadDocument);
router.post("/me/verification", uploadLimiter, validate(submitVerificationSchema), providers.submitVerification);

export default router;
