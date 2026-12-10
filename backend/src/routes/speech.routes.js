import { Router } from "express";
import { transcribe } from "../controllers/request.controller.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { singleAudio } from "../middleware/audioUpload.js";
import { speechLimiter } from "../middleware/rateLimiters.js";

const router = Router();

router.post("/transcribe", authenticate, authorize("CUSTOMER"), speechLimiter, singleAudio, transcribe);

export default router;
