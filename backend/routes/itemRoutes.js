import { Router } from "express";
import {
  createItem,
  getItems,
  getItemById,
  updateItem,
  deleteItem,
  getClaimEligibility,
  requestItemCollection,
  confirmItemDeposit,
  getMyPickupStatus,
} from "../controllers/itemController.js";
import { protect, authorizeRoles } from "../middleware/authMiddleware.js";
import { uploadSingleImage } from "../middleware/uploadMiddleware.js";
import { validateBody } from "../middleware/validateMiddleware.js";
import {
  createItemSchema,
  updateItemSchema,
} from "../utils/itemValidation.js";

const router = Router();

router.get("/", getItems);
router.get("/:id", getItemById);

router.post(
  "/",
  protect,
  authorizeRoles("student"),
  uploadSingleImage,
  validateBody(createItemSchema),
  createItem
);

router.put(
  "/:id",
  protect,
  authorizeRoles("student", "admin"),
  uploadSingleImage,
  validateBody(updateItemSchema),
  updateItem
);

router.patch(
  "/:id",
  protect,
  authorizeRoles("student", "admin"),
  uploadSingleImage,
  validateBody(updateItemSchema),
  updateItem
);

router.delete(
  "/:id",
  protect,
  authorizeRoles("student", "admin"),
  deleteItem
);

router.get(
  "/:id/claim-eligibility",
  protect,
  authorizeRoles("student"),
  getClaimEligibility
);

router.post(
  "/:id/request-collection",
  protect,
  authorizeRoles("student"),
  requestItemCollection
);

router.post(
  "/:id/confirm-deposit",
  protect,
  authorizeRoles("student"),
  confirmItemDeposit
);

router.get(
  "/:id/pickup-status",
  protect,
  authorizeRoles("student"),
  getMyPickupStatus
);

export default router;
