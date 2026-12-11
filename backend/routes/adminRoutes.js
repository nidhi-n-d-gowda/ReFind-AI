import { Router } from "express";
import {
  getAdminStats,
  getAllUsers,
  updateUserRole,
  deleteUser,
  resolveClaimRequest,
  sendManualNotification,
  updateDeskConfig,
  getDeskItems,
  confirmPhysicalReceipt,
  verifyPickupCode,
  confirmPhysicalHandover,
} from "../controllers/adminController.js";
import { protect, authorizeRoles } from "../middleware/authMiddleware.js";

const router = Router();

router.use(protect, authorizeRoles("admin"));

router.get("/stats", getAdminStats);
router.get("/users", getAllUsers);
router.patch("/users/:id/role", updateUserRole);
router.delete("/users/:id", deleteUser);
router.patch("/claims/:notificationId", resolveClaimRequest);
router.post("/notifications", sendManualNotification);
router.put("/desk", updateDeskConfig);
router.get("/desk/items", getDeskItems);
router.patch("/desk/items/:id/confirm-receipt", confirmPhysicalReceipt);
router.post("/desk/verify-pickup", verifyPickupCode);
router.post("/desk/confirm-handover", confirmPhysicalHandover);

export default router;
