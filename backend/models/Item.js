import mongoose from "mongoose";

export const ITEM_TYPES = ["lost", "found"];
export const ITEM_STATUSES = ["open", "matched", "claimed", "closed"];
export const HANDOVER_STATUSES = [
  "not_deposited",
  "awaiting_admin_verification",
  "received_at_desk",
  "ready_for_pickup",
  "collected",
];
export const ITEM_CATEGORIES = [
  "electronics",
  "documents",
  "accessories",
  "keys",
  "clothing",
  "bags",
  "books",
  "other",
];

const itemSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Title is required"],
      trim: true,
      minlength: [3, "Title must be at least 3 characters"],
      maxlength: [120, "Title cannot exceed 120 characters"],
    },
    description: {
      type: String,
      required: [true, "Description is required"],
      trim: true,
      minlength: [5, "Description must be at least 5 characters"],
      maxlength: [2000, "Description cannot exceed 2000 characters"],
    },
    category: {
      type: String,
      required: [true, "Category is required"],
      lowercase: true,
      trim: true,
      enum: {
        values: ITEM_CATEGORIES,
        message: "Invalid item category",
      },
    },
    location: {
      type: String,
      required: [true, "Location is required"],
      trim: true,
      minlength: [2, "Location must be at least 2 characters"],
      maxlength: [150, "Location cannot exceed 150 characters"],
    },
    date: {
      type: Date,
      required: [true, "Date lost or found is required"],
    },
    type: {
      type: String,
      required: [true, "Item type (lost or found) is required"],
      lowercase: true,
      trim: true,
      enum: {
        values: ITEM_TYPES,
        message: "Type must be either 'lost' or 'found'",
      },
    },
    imageUrl: {
      type: String,
      default: "",
      trim: true,
    },
    imagePublicId: {
      type: String,
      default: "",
      select: false,
    },
    status: {
      type: String,
      lowercase: true,
      trim: true,
      enum: {
        values: ITEM_STATUSES,
        message: "Invalid item status",
      },
      default: "open",
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Reporter reference is required"],
    },
    handoverStatus: {
      type: String,
      enum: {
        values: HANDOVER_STATUSES,
        message: "Invalid handover status",
      },
      default: "not_deposited",
      index: true,
    },
    depositConfirmedAt: {
      type: Date,
      default: null,
    },
    receivedAt: {
      type: Date,
      default: null,
    },
    receivedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    approvedClaimant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    collectedAt: {
      type: Date,
      default: null,
    },
    collectedByAdmin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    pickupCode: {
      codeHash: {
        type: String,
        default: "",
        select: false,
      },
      expiresAt: {
        type: Date,
        default: null,
        select: false,
      },
      used: {
        type: Boolean,
        default: false,
        select: false,
      },
      generatedAt: {
        type: Date,
        default: null,
        select: false,
      },
      usedAt: {
        type: Date,
        default: null,
        select: false,
      },
    },
    imageEmbedding: {
      type: [Number],
      default: undefined,
      select: false,
    },
    textEmbedding: {
      type: [Number],
      default: undefined,
      select: false,
    },
  },
  {
    timestamps: true,
  }
);

itemSchema.index({ type: 1, status: 1, category: 1, createdAt: -1 });
itemSchema.index({ reportedBy: 1, createdAt: -1 });

const Item = mongoose.model("Item", itemSchema);

export default Item;
