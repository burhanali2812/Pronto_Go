import { Router } from "express";
import * as categories from "../controllers/category.controller.js";

const router = Router();

// Public: needed on landing and request screens before login.
router.get("/", categories.list);

export default router;
