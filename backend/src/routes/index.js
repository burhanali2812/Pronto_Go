import { Router } from "express";
import healthRoutes from "./health.routes.js";
import authRoutes from "./auth.routes.js";
import userRoutes from "./user.routes.js";
import addressRoutes from "./address.routes.js";
import providerRoutes from "./provider.routes.js";
import categoryRoutes from "./category.routes.js";
import adminRoutes from "./admin.routes.js";
import documentRoutes from "./document.routes.js";
import workerRoutes from "./worker.routes.js";
import requestRoutes from "./request.routes.js";
import speechRoutes from "./speech.routes.js";
import jobRoutes from "./job.routes.js";
import notificationRoutes from "./notification.routes.js";
import shopRoutes from "./shop.routes.js";

const router = Router();

router.use("/health", healthRoutes);
router.use("/auth", authRoutes);
router.use("/users", userRoutes);
router.use("/addresses", addressRoutes);
router.use("/providers", providerRoutes);
router.use("/categories", categoryRoutes);
router.use("/admin", adminRoutes);
router.use("/documents", documentRoutes);
router.use("/workers", workerRoutes);
router.use("/requests", requestRoutes);
router.use("/speech", speechRoutes);
router.use("/jobs", jobRoutes);
router.use("/notifications", notificationRoutes);
router.use("/shops", shopRoutes);

export default router;
