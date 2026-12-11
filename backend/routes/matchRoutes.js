import { Router } from "express";
import {
  getAiServiceHealth,
  getMatchesForItem,
} from "../controllers/matchController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = Router();

router.get("/health", getAiServiceHealth);
router.get("/item/:itemId", protect, getMatchesForItem);

export default router;
