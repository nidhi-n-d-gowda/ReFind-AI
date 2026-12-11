import mongoose from "mongoose";
import { z } from "zod";
import User from "../models/User.js";
import Item from "../models/Item.js";
import Notification from "../models/Notification.js";
import { getOrCreateDeskConfig } from "../models/DeskConfig.js";
import { checkAiHealth } from "../utils/aiClient.js";
import { generatePickupCode, hashPickupCode } from "../utils/pickupCode.js";

const updateRoleSchema = z.object({
  role: z.enum(["student", "admin"], {
    errorMap: () => ({ message: "Role must be 'student' or 'admin'." }),
  }),
});

const resolveClaimSchema = z.object({
  decision: z.enum(["approved", "rejected"], {
    errorMap: () => ({ message: "Decision must be 'approved' or 'rejected'." }),
  }),
  adminNote: z.string().trim().max(300).optional(),
});

const manualNotificationSchema = z.object({
  recipientId: z
    .string({ required_error: "Recipient student ID is required." })
    .trim()
    .refine((id) => mongoose.Types.ObjectId.isValid(id), {
      message: "Invalid recipient student ID.",
    }),
  title: z
    .string({ required_error: "Notification title is required." })
    .trim()
    .min(3, "Title must be at least 3 characters.")
    .max(140, "Title cannot exceed 140 characters."),
  message: z
    .string({ required_error: "Notification message is required." })
    .trim()
    .min(5, "Message must be at least 5 characters.")
    .max(500, "Message cannot exceed 500 characters."),
});

const deskConfigSchema = z.object({
  deskLocation: z
    .string({ required_error: "Desk location is required." })
    .trim()
    .min(3, "Desk location must be at least 3 characters.")
    .max(200, "Desk location cannot exceed 200 characters."),
  collectionHours: z
    .string({ required_error: "Collection hours are required." })
    .trim()
    .min(3, "Collection hours must be at least 3 characters.")
    .max(200, "Collection hours cannot exceed 200 characters."),
  instructions: z
    .string()
    .trim()
    .max(500, "Instructions cannot exceed 500 characters.")
    .optional(),
});

const verifyPickupSchema = z.object({
  pickupCode: z
    .string({ required_error: "Pickup code is required." })
    .trim()
    .min(6, "Invalid pickup code format.")
    .max(32, "Invalid pickup code format."),
});

const confirmHandoverSchema = z.object({
  itemId: z
    .string({ required_error: "Item ID is required." })
    .trim()
    .refine((id) => mongoose.Types.ObjectId.isValid(id), {
      message: "Invalid item ID.",
    }),
  pickupCode: z
    .string({ required_error: "Pickup code is required." })
    .trim()
    .min(6, "Invalid pickup code format.")
    .max(32, "Invalid pickup code format."),
});

/**
 * GET /api/admin/stats
 * Returns live database and AI service statistics for the Admin Dashboard.
 */
export const getAdminStats = async (req, res, next) => {
  try {
    const [
      totalUsers,
      totalStudents,
      totalAdmins,
      totalItems,
      lostItems,
      foundItems,
      openItems,
      matchedItems,
      claimedItems,
      closedItems,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: "student" }),
      User.countDocuments({ role: "admin" }),
      Item.countDocuments(),
      Item.countDocuments({ type: "lost" }),
      Item.countDocuments({ type: "found" }),
      Item.countDocuments({ status: "open" }),
      Item.countDocuments({ status: "matched" }),
      Item.countDocuments({ status: "claimed" }),
      Item.countDocuments({ status: "closed" }),
    ]);

    let aiServiceStatus = "offline";
    try {
      const aiHealth = await checkAiHealth();
      aiServiceStatus = aiHealth?.status || "ok";
    } catch {
      aiServiceStatus = "offline";
    }

    return res.status(200).json({
      success: true,
      stats: {
        users: {
          total: totalUsers,
          students: totalStudents,
          admins: totalAdmins,
        },
        items: {
          total: totalItems,
          lost: lostItems,
          found: foundItems,
          open: openItems,
          matched: matchedItems,
          claimed: claimedItems,
          closed: closedItems,
        },
        aiServiceStatus,
      },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/admin/users
 * Lists users with pagination and optional search/role filtering.
 */
export const getAllUsers = async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      50,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 15)
    );

    const filter = {};
    if (req.query.role && ["student", "admin"].includes(req.query.role)) {
      filter.role = req.query.role;
    }

    if (req.query.search) {
      const safe = String(req.query.search)
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (safe) {
        const regex = new RegExp(safe, "i");
        filter.$or = [{ name: regex }, { email: regex }];
      }
    }

    const skip = (page - 1) * limit;
    const [users, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      User.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      users,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * PATCH /api/admin/users/:id/role
 * Updates a user's role (prevents admin from self-demoting).
 */
export const updateUserRole = async (req, res, next) => {
  try {
    const parsed = updateRoleSchema.safeParse(req.body);
    if (!parsed.success) {
      const err = new Error(parsed.error.issues[0]?.message || "Invalid role.");
      err.statusCode = 400;
      return next(err);
    }

    if (req.params.id === req.user._id.toString()) {
      const err = new Error("You cannot change your own admin role.");
      err.statusCode = 400;
      return next(err);
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { role: parsed.data.role },
      { new: true, runValidators: true }
    );

    if (!user) {
      const err = new Error("User not found.");
      err.statusCode = 404;
      return next(err);
    }

    return res.status(200).json({
      success: true,
      message: `User role updated to ${user.role}.`,
      user,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * DELETE /api/admin/users/:id
 * Deletes a non-self user account and their notifications.
 */
export const deleteUser = async (req, res, next) => {
  try {
    if (req.params.id === req.user._id.toString()) {
      const err = new Error("You cannot delete your own account.");
      err.statusCode = 400;
      return next(err);
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      const err = new Error("User not found.");
      err.statusCode = 404;
      return next(err);
    }

    await Notification.deleteMany({ recipient: user._id });
    await user.deleteOne();

    return res.status(200).json({
      success: true,
      message: "User deleted successfully.",
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * PATCH /api/admin/claims/:notificationId
 * Admin verifies and approves or rejects a student's collection request.
 */
export const resolveClaimRequest = async (req, res, next) => {
  try {
    const parsed = resolveClaimSchema.safeParse(req.body);
    if (!parsed.success) {
      const err = new Error(
        parsed.error.issues[0]?.message || "Invalid claim decision."
      );
      err.statusCode = 400;
      return next(err);
    }

    const { decision, adminNote } = parsed.data;
    const notification = await Notification.findById(req.params.notificationId);

    if (!notification || notification.type !== "collection_request") {
      const err = new Error("Collection request notification not found.");
      err.statusCode = 404;
      return next(err);
    }

    if (notification.claimStatus && notification.claimStatus !== "pending") {
      const err = new Error(
        `This collection request has already been ${notification.claimStatus}.`
      );
      err.statusCode = 409;
      return next(err);
    }

    const item = await Item.findById(notification.relatedItem);
    if (!item) {
      const err = new Error("Associated item report no longer exists.");
      err.statusCode = 404;
      return next(err);
    }

    if (decision === "approved" && item.handoverStatus !== "received_at_desk") {
      const err = new Error(
        "Item must be physically received at the Lost & Found Desk before approving collection and issuing a pickup code."
      );
      err.statusCode = 400;
      return next(err);
    }

    // Sync decision across all admin copies of this collection request
    await Notification.updateMany(
      {
        type: "collection_request",
        relatedItem: notification.relatedItem,
        requestedBy: notification.requestedBy,
      },
      {
        $set: { claimStatus: decision, isRead: true },
      }
    );

    const notificationsToSend = [];
    if (decision === "approved") {
      const ttlHours = Math.max(
        1,
        Number.parseInt(process.env.PICKUP_CODE_TTL_HOURS, 10) || 72
      );
      const now = new Date();
      const expiresAt = new Date(now.getTime() + ttlHours * 60 * 60 * 1000);
      const plainCode = generatePickupCode();

      item.status = "claimed";
      item.handoverStatus = "ready_for_pickup";
      item.approvedClaimant = notification.requestedBy;
      item.pickupCode = {
        codeHash: hashPickupCode(plainCode),
        expiresAt,
        used: false,
        generatedAt: now,
        usedAt: null,
      };
      await item.save();

      if (notification.matchedItem) {
        await Item.findByIdAndUpdate(notification.matchedItem, {
          status: "claimed",
        }).catch(() => {});
      }

      const desk = await getOrCreateDeskConfig();

      if (notification.requestedBy) {
        notificationsToSend.push({
          recipient: notification.requestedBy,
          type: "item_status",
          title: "Claim Approved — Pickup Code Issued",
          message: `Your claim for "${item.title}" is approved. One-time Pickup Code: ${plainCode} (expires ${expiresAt.toLocaleString()}). Collect at: ${desk.deskLocation} (${desk.collectionHours}).${
            adminNote ? ` Note: ${adminNote}` : ""
          }`,
          relatedItem: item._id,
        });
      }

      if (
        item.reportedBy &&
        item.reportedBy.toString() !== notification.requestedBy?.toString()
      ) {
        notificationsToSend.push({
          recipient: item.reportedBy,
          type: "item_status",
          title: "Found Item Claim Approved",
          message: `An administrator verified and approved a claim for "${item.title}". Pickup has been scheduled at the Lost & Found Desk.`,
          relatedItem: item._id,
        });
      }
    } else if (notification.requestedBy) {
      notificationsToSend.push({
        recipient: notification.requestedBy,
        type: "item_status",
        title: "Collection Claim Not Approved",
        message: `An administrator could not verify your claim for "${item.title}".${
          adminNote ? ` Reason: ${adminNote}` : ""
        }`,
        relatedItem: item._id,
      });
    }

    if (notificationsToSend.length > 0) {
      await Notification.insertMany(notificationsToSend);
    }

    return res.status(200).json({
      success: true,
      message: `Collection request ${decision}.`,
      claimStatus: decision,
      itemStatus: item.status,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/admin/notifications
 * Allows an authenticated admin to send a manual notification to a specific student.
 */
export const sendManualNotification = async (req, res, next) => {
  try {
    const parsed = manualNotificationSchema.safeParse(req.body);
    if (!parsed.success) {
      const err = new Error(
        parsed.error.issues[0]?.message || "Invalid notification payload."
      );
      err.statusCode = 400;
      return next(err);
    }

    const { recipientId, title, message } = parsed.data;

    const student = await User.findById(recipientId).select("_id name role");
    if (!student) {
      const err = new Error("Selected student account not found.");
      err.statusCode = 404;
      return next(err);
    }

    if (student.role !== "student") {
      const err = new Error(
        "Manual notifications can only be sent to registered student accounts."
      );
      err.statusCode = 400;
      return next(err);
    }

    const notification = await Notification.create({
      recipient: student._id,
      type: "admin_message",
      title,
      message,
      isRead: false,
    });

    return res.status(201).json({
      success: true,
      message: `Notification sent to ${student.name}.`,
      notification: {
        _id: notification._id,
        recipientId: notification.recipient,
        type: notification.type,
        title: notification.title,
        message: notification.message,
        isRead: notification.isRead,
        createdAt: notification.createdAt,
      },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/desk
 * Returns configured Lost & Found Desk location and collection hours.
 */
export const getDeskConfig = async (req, res, next) => {
  try {
    const config = await getOrCreateDeskConfig();
    return res.status(200).json({
      success: true,
      desk: {
        deskLocation: config.deskLocation,
        collectionHours: config.collectionHours,
        instructions: config.instructions,
        updatedAt: config.updatedAt,
      },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * PUT /api/admin/desk
 * Allows an admin to configure Lost & Found Desk location and collection hours.
 */
export const updateDeskConfig = async (req, res, next) => {
  try {
    const parsed = deskConfigSchema.safeParse(req.body);
    if (!parsed.success) {
      const err = new Error(
        parsed.error.issues[0]?.message || "Invalid desk configuration."
      );
      err.statusCode = 400;
      return next(err);
    }

    const config = await getOrCreateDeskConfig();
    config.deskLocation = parsed.data.deskLocation;
    config.collectionHours = parsed.data.collectionHours;
    if (parsed.data.instructions !== undefined) {
      config.instructions = parsed.data.instructions;
    }
    config.updatedBy = req.user._id;
    await config.save();

    return res.status(200).json({
      success: true,
      message: "Lost & Found Desk settings updated.",
      desk: {
        deskLocation: config.deskLocation,
        collectionHours: config.collectionHours,
        instructions: config.instructions,
        updatedAt: config.updatedAt,
      },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/admin/desk/items
 * Lists found items in the desk custody workflow (awaiting verification,
 * received at desk, ready for pickup, collected).
 */
export const getDeskItems = async (req, res, next) => {
  try {
    const filter = { type: "found" };
    if (req.query.handoverStatus) {
      filter.handoverStatus = String(req.query.handoverStatus).trim();
    } else {
      filter.handoverStatus = { $ne: "not_deposited" };
    }

    const items = await Item.find(filter)
      .select("+pickupCode.expiresAt +pickupCode.used +pickupCode.generatedAt")
      .populate("reportedBy", "name email")
      .populate("receivedBy", "name")
      .populate("approvedClaimant", "name email")
      .populate("collectedByAdmin", "name")
      .sort({ updatedAt: -1 })
      .limit(100);

    const safeItems = items.map((doc) => {
      const obj = doc.toObject();
      obj.hasPickupCode = Boolean(obj.pickupCode?.generatedAt);
      obj.pickupCodeExpiresAt = obj.pickupCode?.expiresAt || null;
      obj.pickupCodeUsed = Boolean(obj.pickupCode?.used);
      delete obj.pickupCode;
      return obj;
    });

    return res.status(200).json({
      success: true,
      items: safeItems,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * PATCH /api/admin/desk/items/:id/confirm-receipt
 * Admin confirms physical receipt of a deposited found item at the desk.
 */
export const confirmPhysicalReceipt = async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) {
      const err = new Error("Item report not found.");
      err.statusCode = 404;
      return next(err);
    }

    if (item.type !== "found") {
      const err = new Error("Only found items can be received at the desk.");
      err.statusCode = 400;
      return next(err);
    }

    if (item.handoverStatus !== "awaiting_admin_verification") {
      const err = new Error(
        `Item is not awaiting deposit verification (current status: ${item.handoverStatus}).`
      );
      err.statusCode = 409;
      return next(err);
    }

    const now = new Date();
    item.handoverStatus = "received_at_desk";
    item.receivedAt = now;
    item.receivedBy = req.user._id;
    await item.save();

    const desk = await getOrCreateDeskConfig();

    await Notification.create({
      recipient: item.reportedBy,
      type: "item_status",
      title: "Item Received at Lost & Found Desk",
      message: `Staff confirmed physical receipt of "${item.title}" at ${desk.deskLocation} on ${now.toLocaleString()}. Thank you for turning it in.`,
      relatedItem: item._id,
    });

    return res.status(200).json({
      success: true,
      message: "Physical receipt confirmed.",
      item,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/admin/desk/verify-pickup
 * Admin verifies a student's one-time pickup code before handing over the item.
 */
export const verifyPickupCode = async (req, res, next) => {
  try {
    const parsed = verifyPickupSchema.safeParse(req.body);
    if (!parsed.success) {
      const err = new Error(
        parsed.error.issues[0]?.message || "Invalid pickup code."
      );
      err.statusCode = 400;
      return next(err);
    }

    const codeHash = hashPickupCode(parsed.data.pickupCode);
    const item = await Item.findOne({ "pickupCode.codeHash": codeHash })
      .select("+pickupCode.codeHash +pickupCode.expiresAt +pickupCode.used")
      .populate("reportedBy", "name email")
      .populate("approvedClaimant", "name email");

    if (!item) {
      const err = new Error("Invalid pickup code.");
      err.statusCode = 404;
      return next(err);
    }

    if (item.pickupCode?.used) {
      const err = new Error("This pickup code has already been used.");
      err.statusCode = 409;
      return next(err);
    }

    if (
      item.pickupCode?.expiresAt &&
      new Date() > new Date(item.pickupCode.expiresAt)
    ) {
      const err = new Error("This pickup code has expired.");
      err.statusCode = 410;
      return next(err);
    }

    if (item.handoverStatus !== "ready_for_pickup") {
      const err = new Error(
        `Item is not ready for pickup (status: ${item.handoverStatus}).`
      );
      err.statusCode = 400;
      return next(err);
    }

    return res.status(200).json({
      success: true,
      message: "Pickup code verified. Ready for physical handover.",
      verification: {
        itemId: item._id,
        title: item.title,
        category: item.category,
        location: item.location,
        imageUrl: item.imageUrl,
        handoverStatus: item.handoverStatus,
        expiresAt: item.pickupCode.expiresAt,
        claimant: item.approvedClaimant,
        finder: item.reportedBy,
      },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/admin/desk/confirm-handover
 * Admin confirms physical handover after verifying the pickup code,
 * invalidating the code immediately and marking the item Collected/Returned.
 */
export const confirmPhysicalHandover = async (req, res, next) => {
  try {
    const parsed = confirmHandoverSchema.safeParse(req.body);
    if (!parsed.success) {
      const err = new Error(
        parsed.error.issues[0]?.message || "Invalid handover payload."
      );
      err.statusCode = 400;
      return next(err);
    }

    const { itemId, pickupCode } = parsed.data;
    const codeHash = hashPickupCode(pickupCode);

    const item = await Item.findById(itemId).select(
      "+pickupCode.codeHash +pickupCode.expiresAt +pickupCode.used"
    );

    if (!item) {
      const err = new Error("Item report not found.");
      err.statusCode = 404;
      return next(err);
    }

    if (item.pickupCode?.used || item.handoverStatus === "collected") {
      const err = new Error("This pickup code has already been used.");
      err.statusCode = 409;
      return next(err);
    }

    if (!item.pickupCode?.codeHash || item.pickupCode.codeHash !== codeHash) {
      const err = new Error("Invalid pickup code for this item.");
      err.statusCode = 400;
      return next(err);
    }

    if (
      item.pickupCode?.expiresAt &&
      new Date() > new Date(item.pickupCode.expiresAt)
    ) {
      const err = new Error("This pickup code has expired.");
      err.statusCode = 410;
      return next(err);
    }

    if (item.handoverStatus !== "ready_for_pickup") {
      const err = new Error(
        `Item is not ready for handover (status: ${item.handoverStatus}).`
      );
      err.statusCode = 400;
      return next(err);
    }

    const now = new Date();
    item.pickupCode.used = true;
    item.pickupCode.usedAt = now;
    item.pickupCode.codeHash = ""; // Invalidate code immediately
    item.handoverStatus = "collected";
    item.status = "closed";
    item.collectedAt = now;
    item.collectedByAdmin = req.user._id;
    await item.save();

    const notifications = [];
    if (item.approvedClaimant) {
      notifications.push({
        recipient: item.approvedClaimant,
        type: "item_status",
        title: "Item Successfully Collected",
        message: `You have collected "${item.title}" on ${now.toLocaleString()}. Thank you for using ReFind AI.`,
        relatedItem: item._id,
      });
    }
    if (
      item.reportedBy &&
      item.reportedBy.toString() !== item.approvedClaimant?.toString()
    ) {
      notifications.push({
        recipient: item.reportedBy,
        type: "item_status",
        title: "Item Successfully Returned to Owner",
        message: `The found item "${item.title}" you turned in has been verified and returned to its claimant.`,
        relatedItem: item._id,
      });
    }

    if (notifications.length > 0) {
      await Notification.insertMany(notifications);
    }

    return res.status(200).json({
      success: true,
      message: "Physical handover confirmed. Item marked as Collected/Returned.",
      handoverStatus: item.handoverStatus,
      status: item.status,
      collectedAt: item.collectedAt,
    });
  } catch (error) {
    return next(error);
  }
};
