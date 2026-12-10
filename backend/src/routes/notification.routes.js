import { Router } from "express";
import * as notifications from "../controllers/notification.controller.js";
import { validate } from "../middleware/validate.js";
import { authenticate } from "../middleware/auth.js";
import { uuidParam } from "../validators/common.js";
import { deviceTokenSchema, listNotificationsQuery } from "../validators/notification.validators.js";

const router = Router();

// Every route is scoped to the signed-in user; ids from the client never pick another user.
router.use(authenticate);
router.get("/", validate(listNotificationsQuery, "query"), notifications.list);
router.post("/read-all", notifications.readAll);
router.post("/:id/read", validate(uuidParam, "params"), notifications.read);
router.post("/devices", validate(deviceTokenSchema), notifications.registerDevice);
router.delete("/devices", validate(deviceTokenSchema), notifications.unregisterDevice);

export default router;
