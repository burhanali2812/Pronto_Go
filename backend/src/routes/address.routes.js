import { Router } from "express";
import * as addresses from "../controllers/address.controller.js";
import { validate } from "../middleware/validate.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { createAddressSchema, updateAddressSchema } from "../validators/address.validators.js";
import { uuidParam } from "../validators/common.js";

const router = Router();

router.use(authenticate, authorize("CUSTOMER"));
router.get("/", addresses.list);
router.post("/", validate(createAddressSchema), addresses.create);
router.patch("/:id", validate(uuidParam, "params"), validate(updateAddressSchema), addresses.update);
router.delete("/:id", validate(uuidParam, "params"), addresses.remove);

export default router;
