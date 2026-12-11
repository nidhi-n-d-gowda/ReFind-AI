import mongoose from "mongoose";

const deskConfigSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      unique: true,
      default: "default",
    },
    deskLocation: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
      default: "Designated Campus Security Room",
    },
    collectionHours: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
      default: "Monday - Friday, 9:00 AM - 5:00 PM",
    },
    instructions: {
      type: String,
      trim: true,
      maxlength: 500,
      default:
        "Please bring your valid campus ID card when depositing or collecting an item.",
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

const DeskConfig = mongoose.model("DeskConfig", deskConfigSchema);

export const getOrCreateDeskConfig = async () => {
  let config = await DeskConfig.findOne({ key: "default" });
  if (!config) {
    config = await DeskConfig.create({ key: "default" });
  }
  return config;
};

export default DeskConfig;
