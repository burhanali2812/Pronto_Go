import { Router } from "express";
import * as shops from "../controllers/shop.controller.js";
import { validate } from "../middleware/validate.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { uuidParam } from "../validators/common.js";
import { shopSearchQuery } from "../validators/shop.validators.js";

const router = Router();
const id = validate(uuidParam, "params");

router.use(authenticate, authorize("CUSTOMER"));
router.get("/", validate(shopSearchQuery, "query"), shops.search);
router.get("/favorites", shops.favorites);
router.get("/recent", shops.recent);
router.get("/:id", id, shops.get);
router.put("/:id/favorite", id, shops.favorite);
router.delete("/:id/favorite", id, shops.unfavorite);

export default router;
