import mongoose from "mongoose";
import Item, {
  ITEM_CATEGORIES,
  ITEM_STATUSES,
  ITEM_TYPES,
} from "../models/Item.js";
import Notification from "../models/Notification.js";
import User from "../models/User.js";
import { getOrCreateDeskConfig } from "../models/DeskConfig.js";
import {
  uploadImageBuffer,
  deleteCloudinaryImage,
} from "../config/cloudinary.js";
import {
  generateItemEmbeddings,
  findAiMatches,
} from "../utils/aiClient.js";

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const isOwnerOrAdmin = (item, user) =>
  item.reportedBy.toString() === user._id.toString() || user.role === "admin";

const notifyPotentialMatches = async (newItem) => {
  try {
    const oppositeType = newItem.type === "lost" ? "found" : "lost";
    const candidates = await Item.find({
      _id: { $ne: newItem._id },
      type: oppositeType,
      status: "open",
    })
      .select("+imageEmbedding +textEmbedding")
      .sort({ createdAt: -1 })
      .limit(50);

    if (candidates.length === 0) return;

    const toPayload = (doc) => ({
      id: doc._id.toString(),
      type: doc.type,
      title: doc.title,
      description: doc.description,
      category: doc.category,
      location: doc.location,
      imageUrl: doc.imageUrl || "",
      imageEmbedding:
        Array.isArray(doc.imageEmbedding) && doc.imageEmbedding.length > 0
          ? doc.imageEmbedding
          : null,
      textEmbedding:
        Array.isArray(doc.textEmbedding) && doc.textEmbedding.length > 0
          ? doc.textEmbedding
          : null,
    });

    const aiRes = await findAiMatches({
      sourceItem: toPayload(newItem),
      candidates: candidates.map(toPayload),
      minScore: 60,
      limit: 3,
    });

    if (!aiRes?.matches?.length) return;

    const candidateMap = new Map(
      candidates.map((c) => [c._id.toString(), c])
    );
    const newReporterId = (
      newItem.reportedBy?._id || newItem.reportedBy
    ).toString();

    const notifications = [];
    for (const m of aiRes.matches) {
      const matched = candidateMap.get(m.itemId);
      if (!matched) continue;

      notifications.push({
        recipient: newReporterId,
        type: "match_found",
        title: `Possible AI Match (${m.overallScore}%)`,
        message: `Your ${newItem.type} report "${newItem.title}" resembles "${matched.title}" (${m.overallScore}% similarity score; not proof of ownership).`,
        relatedItem: newItem._id,
        matchedItem: matched._id,
        similarityScore: m.overallScore,
      });

      if (matched.reportedBy.toString() !== newReporterId) {
        notifications.push({
          recipient: matched.reportedBy,
          type: "match_found",
          title: `Possible AI Match (${m.overallScore}%)`,
          message: `A newly reported ${newItem.type} item "${newItem.title}" resembles your ${matched.type} item "${matched.title}" (${m.overallScore}% similarity score; not proof of ownership).`,
          relatedItem: matched._id,
          matchedItem: newItem._id,
          similarityScore: m.overallScore,
        });
      }
    }

    if (notifications.length > 0) {
      await Notification.insertMany(notifications);
    }
  } catch (err) {
    console.warn(`[Notify] Auto-match notification skipped: ${err.message}`);
  }
};

const notifyAdminsNewReport = async (newItem) => {
  try {
    const admins = await User.find({ role: "admin" }).select("_id");
    if (admins.length === 0) return;

    const reporterName = newItem.reportedBy?.name || "A student";
    const typeLabel = newItem.type === "lost" ? "Lost" : "Found";

    const docs = admins.map((admin) => ({
      recipient: admin._id,
      type: "new_report",
      title: `New ${typeLabel} Item Reported`,
      message: `${reporterName} reported a ${newItem.type} item: "${newItem.title}" (${newItem.category} • ${newItem.location}).`,
      relatedItem: newItem._id,
    }));

    await Notification.insertMany(docs);
  } catch (err) {
    console.warn(`[Notify] Admin new-report notification skipped: ${err.message}`);
  }
};

/**
 * POST /api/items
 * Creates a new Lost or Found item report (authenticated students only).
 */
export const createItem = async (req, res, next) => {
  try {
    const payload = { ...req.validatedBody };
    let imageUrl = payload.imageUrl || "";
    let imagePublicId = "";

    if (req.file) {
      const uploaded = await uploadImageBuffer(req.file.buffer);
      imageUrl = uploaded.imageUrl;
      imagePublicId = uploaded.imagePublicId;
    }

    const embeddings = await generateItemEmbeddings({
      title: payload.title,
      description: payload.description,
      imageUrl,
    });

    const item = await Item.create({
      ...payload,
      imageUrl,
      imagePublicId,
      status: "open",
      reportedBy: req.user._id,
      ...(embeddings?.imageEmbedding
        ? { imageEmbedding: embeddings.imageEmbedding }
        : {}),
      ...(embeddings?.textEmbedding
        ? { textEmbedding: embeddings.textEmbedding }
        : {}),
    });

    await item.populate("reportedBy", "name role");

    // Persist notifications before responding so unread counts are immediately accurate
    await Promise.all([
      notifyPotentialMatches(item),
      notifyAdminsNewReport(item),
    ]);

    const itemObj = item.toObject();
    delete itemObj.imagePublicId;
    delete itemObj.imageEmbedding;
    delete itemObj.textEmbedding;

    return res.status(201).json({
      success: true,
      message: "Item reported successfully.",
      item: itemObj,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/items
 * Lists items with pagination, type, category, status, and keyword filtering.
 */
export const getItems = async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      50,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 10)
    );

    const filter = {};

    if (req.query.type) {
      const type = String(req.query.type).trim().toLowerCase();
      if (!ITEM_TYPES.includes(type)) {
        const err = new Error(`Type must be one of: ${ITEM_TYPES.join(", ")}`);
        err.statusCode = 400;
        return next(err);
      }
      filter.type = type;
    }

    if (req.query.category) {
      const category = String(req.query.category).trim().toLowerCase();
      if (!ITEM_CATEGORIES.includes(category)) {
        const err = new Error(
          `Category must be one of: ${ITEM_CATEGORIES.join(", ")}`
        );
        err.statusCode = 400;
        return next(err);
      }
      filter.category = category;
    }

    if (req.query.status) {
      const status = String(req.query.status).trim().toLowerCase();
      if (!ITEM_STATUSES.includes(status)) {
        const err = new Error(
          `Status must be one of: ${ITEM_STATUSES.join(", ")}`
        );
        err.statusCode = 400;
        return next(err);
      }
      filter.status = status;
    }

    if (req.query.reportedBy) {
      const reportedBy = String(req.query.reportedBy).trim();
      if (!mongoose.Types.ObjectId.isValid(reportedBy)) {
        const err = new Error("Invalid reportedBy user identifier.");
        err.statusCode = 400;
        return next(err);
      }
      filter.reportedBy = reportedBy;
    }

    if (req.query.search) {
      const safeSearch = escapeRegex(String(req.query.search).trim());
      if (safeSearch) {
        const regex = new RegExp(safeSearch, "i");
        filter.$or = [
          { title: regex },
          { description: regex },
          { location: regex },
        ];
      }
    }

    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      Item.find(filter)
        .populate("reportedBy", "name role")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Item.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      items,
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
 * GET /api/items/:id
 * Fetches a single item report by ID.
 */
export const getItemById = async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id).populate(
      "reportedBy",
      "name role"
    );

    if (!item) {
      const error = new Error("Item report not found.");
      error.statusCode = 404;
      return next(error);
    }

    return res.status(200).json({
      success: true,
      item,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * PUT / PATCH /api/items/:id
 * Updates an item report (owner or admin only).
 */
export const updateItem = async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id).select("+imagePublicId");

    if (!item) {
      const error = new Error("Item report not found.");
      error.statusCode = 404;
      return next(error);
    }

    if (!isOwnerOrAdmin(item, req.user)) {
      const error = new Error(
        "Forbidden: you can only update your own item reports."
      );
      error.statusCode = 403;
      return next(error);
    }

    const updates = { ...req.validatedBody };

    if (req.file) {
      const uploaded = await uploadImageBuffer(req.file.buffer);
      if (item.imagePublicId) {
        await deleteCloudinaryImage(item.imagePublicId);
      }
      updates.imageUrl = uploaded.imageUrl;
      updates.imagePublicId = uploaded.imagePublicId;
    }

    const previousStatus = item.status;
    Object.assign(item, updates);

    if (
      updates.title !== undefined ||
      updates.description !== undefined ||
      updates.imageUrl !== undefined ||
      req.file
    ) {
      const embeddings = await generateItemEmbeddings({
        title: item.title,
        description: item.description,
        imageUrl: item.imageUrl,
      });
      if (embeddings?.imageEmbedding) {
        item.imageEmbedding = embeddings.imageEmbedding;
      }
      if (embeddings?.textEmbedding) {
        item.textEmbedding = embeddings.textEmbedding;
      }
    }

    await item.save();

    if (
      updates.status &&
      updates.status !== previousStatus &&
      item.reportedBy.toString() !== req.user._id.toString()
    ) {
      await Notification.create({
        recipient: item.reportedBy,
        type: "item_status",
        title: "Item Status Updated",
        message: `An administrator updated the status of "${item.title}" from ${previousStatus} to ${item.status}.`,
        relatedItem: item._id,
      }).catch(() => {});
    }

    await item.populate("reportedBy", "name role");

    const itemObj = item.toObject();
    delete itemObj.imagePublicId;
    delete itemObj.imageEmbedding;
    delete itemObj.textEmbedding;

    return res.status(200).json({
      success: true,
      message: "Item report updated successfully.",
      item: itemObj,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * DELETE /api/items/:id
 * Deletes an item report (owner or admin only).
 */
export const deleteItem = async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id).select("+imagePublicId");

    if (!item) {
      const error = new Error("Item report not found.");
      error.statusCode = 404;
      return next(error);
    }

    if (!isOwnerOrAdmin(item, req.user)) {
      const error = new Error(
        "Forbidden: you can only delete your own item reports."
      );
      error.statusCode = 403;
      return next(error);
    }

    if (item.imagePublicId) {
      await deleteCloudinaryImage(item.imagePublicId);
    }

    await item.deleteOne();

    return res.status(200).json({
      success: true,
      message: "Item report deleted successfully.",
    });
  } catch (error) {
    return next(error);
  }
};

const toAiPayload = (doc) => ({
  id: doc._id.toString(),
  type: doc.type,
  title: doc.title,
  description: doc.description,
  category: doc.category,
  location: doc.location,
  imageUrl: doc.imageUrl || "",
  imageEmbedding:
    Array.isArray(doc.imageEmbedding) && doc.imageEmbedding.length > 0
      ? doc.imageEmbedding
      : null,
  textEmbedding:
    Array.isArray(doc.textEmbedding) && doc.textEmbedding.length > 0
      ? doc.textEmbedding
      : null,
});

const evaluateClaimEligibility = async (foundItem, studentId) => {
  if (foundItem.type !== "found") {
    return {
      eligible: false,
      statusCode: 400,
      reason: "Collection requests can only be submitted for found items.",
    };
  }

  if (foundItem.status === "claimed" || foundItem.status === "closed") {
    return {
      eligible: false,
      statusCode: 400,
      reason: `This item is already ${foundItem.status} and cannot be requested.`,
    };
  }

  if (foundItem.reportedBy.toString() === studentId.toString()) {
    return {
      eligible: false,
      statusCode: 403,
      reason: "You cannot claim a found item that you reported.",
    };
  }

  const existingRequest = await Notification.findOne({
    type: "collection_request",
    relatedItem: foundItem._id,
    requestedBy: studentId,
  }).select("claimStatus");

  if (existingRequest) {
    return {
      eligible: false,
      alreadyRequested: true,
      claimStatus: existingRequest.claimStatus || "pending",
      statusCode: 409,
      reason: `You have already submitted a collection request (status: ${
        existingRequest.claimStatus || "pending"
      }).`,
    };
  }

  const studentLostItems = await Item.find({
    reportedBy: studentId,
    type: "lost",
    status: { $in: ["open", "matched"] },
  })
    .select("+imageEmbedding +textEmbedding")
    .sort({ createdAt: -1 })
    .limit(25);

  if (studentLostItems.length === 0) {
    return {
      eligible: false,
      statusCode: 403,
      reason:
        "You must have an open lost item report that matches this found item before requesting collection.",
    };
  }

  try {
    const aiRes = await findAiMatches({
      sourceItem: toAiPayload(foundItem),
      candidates: studentLostItems.map(toAiPayload),
      minScore: 40,
      limit: 1,
    });

    if (aiRes?.matches?.length > 0) {
      const top = aiRes.matches[0];
      const matchedDoc = studentLostItems.find(
        (it) => it._id.toString() === top.itemId
      );
      return {
        eligible: true,
        matchingLostItem: matchedDoc
          ? {
              id: matchedDoc._id,
              title: matchedDoc.title,
              similarityScore: top.overallScore,
            }
          : null,
      };
    }

    return {
      eligible: false,
      statusCode: 403,
      reason:
        "None of your open lost reports match this found item closely enough to request a claim.",
    };
  } catch {
    // Fallback if AI service is temporarily unreachable: require same category
    const sameCategory = studentLostItems.find(
      (it) => it.category === foundItem.category
    );
    if (sameCategory) {
      return {
        eligible: true,
        matchingLostItem: {
          id: sameCategory._id,
          title: sameCategory.title,
          similarityScore: null,
        },
      };
    }
    return {
      eligible: false,
      statusCode: 403,
      reason:
        "You must have a matching lost item report in this category before requesting collection.",
    };
  }
};

/**
 * GET /api/items/:id/claim-eligibility
 * Checks whether the logged-in student is eligible to request collection for a found item.
 */
export const getClaimEligibility = async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id).select(
      "+imageEmbedding +textEmbedding"
    );
    if (!item) {
      const error = new Error("Item report not found.");
      error.statusCode = 404;
      return next(error);
    }

    const result = await evaluateClaimEligibility(item, req.user._id);
    return res.status(200).json({
      success: true,
      eligible: result.eligible,
      alreadyRequested: Boolean(result.alreadyRequested),
      claimStatus: result.claimStatus || null,
      reason: result.reason || null,
      matchingLostItem: result.matchingLostItem || null,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/items/:id/request-collection
 * Allows an eligible authenticated student (with a matching lost report, and NOT the finder)
 * to request collection of a found item, notifying all campus administrators.
 */
export const requestItemCollection = async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id).select(
      "+imageEmbedding +textEmbedding"
    );

    if (!item) {
      const error = new Error("Item report not found.");
      error.statusCode = 404;
      return next(error);
    }

    const eligibility = await evaluateClaimEligibility(item, req.user._id);
    if (!eligibility.eligible) {
      const error = new Error(eligibility.reason);
      error.statusCode = eligibility.statusCode || 403;
      return next(error);
    }

    const note =
      typeof req.body?.note === "string" ? req.body.note.trim().slice(0, 300) : "";

    const admins = await User.find({ role: "admin" }).select("_id");
    if (admins.length > 0) {
      const matchHint = eligibility.matchingLostItem
        ? ` (Matched lost report: "${eligibility.matchingLostItem.title}"${
            eligibility.matchingLostItem.similarityScore !== null
              ? ` • ${eligibility.matchingLostItem.similarityScore}% AI similarity`
              : ""
          })`
        : "";

      const docs = admins.map((admin) => ({
        recipient: admin._id,
        type: "collection_request",
        title: "Collection Request Pending Verification",
        message: `${req.user.name} (${req.user.email}) requested collection for found item "${item.title}"${matchHint}${
          note ? ` — Student note: ${note}` : "."
        }`,
        relatedItem: item._id,
        matchedItem: eligibility.matchingLostItem?.id || null,
        requestedBy: req.user._id,
        claimStatus: "pending",
        similarityScore: eligibility.matchingLostItem?.similarityScore ?? null,
      }));
      await Notification.insertMany(docs);
    }

    return res.status(201).json({
      success: true,
      message:
        "Collection request sent to campus administrators for verification.",
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/items/:id/confirm-deposit
 * Allows the student who reported a FOUND item to confirm they deposited it
 * at the designated Lost & Found Desk. Moves handoverStatus to
 * 'awaiting_admin_verification' (never marks as physically received).
 */
export const confirmItemDeposit = async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) {
      const error = new Error("Item report not found.");
      error.statusCode = 404;
      return next(error);
    }

    if (item.type !== "found") {
      const error = new Error("Only found items can be deposited at the desk.");
      error.statusCode = 400;
      return next(error);
    }

    if (item.reportedBy.toString() !== req.user._id.toString()) {
      const error = new Error(
        "Forbidden: only the student who reported this found item can confirm its deposit."
      );
      error.statusCode = 403;
      return next(error);
    }

    if (item.handoverStatus !== "not_deposited") {
      const error = new Error(
        `Deposit already confirmed (current handover status: ${item.handoverStatus}).`
      );
      error.statusCode = 409;
      return next(error);
    }

    item.handoverStatus = "awaiting_admin_verification";
    item.depositConfirmedAt = new Date();
    await item.save();

    const admins = await User.find({ role: "admin" }).select("_id");
    if (admins.length > 0) {
      const docs = admins.map((admin) => ({
        recipient: admin._id,
        type: "item_status",
        title: "Finder Confirmed Deposit — Awaiting Receipt",
        message: `${req.user.name} confirmed depositing found item "${item.title}" at the Lost & Found Desk. Please verify physical receipt.`,
        relatedItem: item._id,
      }));
      await Notification.insertMany(docs);
    }

    await item.populate("reportedBy", "name role");

    return res.status(200).json({
      success: true,
      message:
        "Deposit confirmed. Awaiting physical verification by an administrator.",
      item,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/items/:id/pickup-status
 * Returns pickup readiness and desk instructions ONLY to the approved claimant.
 */
export const getMyPickupStatus = async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id).select(
      "+pickupCode.expiresAt +pickupCode.used +pickupCode.generatedAt"
    );

    if (!item) {
      const error = new Error("Item report not found.");
      error.statusCode = 404;
      return next(error);
    }

    if (
      !item.approvedClaimant ||
      item.approvedClaimant.toString() !== req.user._id.toString()
    ) {
      const error = new Error(
        "Forbidden: pickup details are only accessible to the approved claimant."
      );
      error.statusCode = 403;
      return next(error);
    }

    const desk = await getOrCreateDeskConfig();

    return res.status(200).json({
      success: true,
      handoverStatus: item.handoverStatus,
      expiresAt: item.pickupCode?.expiresAt || null,
      used: Boolean(item.pickupCode?.used),
      generatedAt: item.pickupCode?.generatedAt || null,
      deskLocation: desk.deskLocation,
      collectionHours: desk.collectionHours,
      instructions: desk.instructions,
    });
  } catch (error) {
    return next(error);
  }
};
