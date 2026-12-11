import dotenv from "dotenv";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import User from "../models/User.js";

dotenv.config();

/**
 * CLI utility to securely provision an admin account using environment variables:
 *   ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD
 * Usage:
 *   $env:ADMIN_NAME="Campus Admin"; $env:ADMIN_EMAIL="admin@campus.edu"; $env:ADMIN_PASSWORD="StrongPassword123"; node utils/createAdmin.js
 */
const run = async () => {
  const name = process.env.ADMIN_NAME?.trim();
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!name || !email || !password) {
    console.error(
      "Missing required environment variables: ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD."
    );
    process.exit(1);
  }

  if (password.length < 8) {
    console.error("ADMIN_PASSWORD must be at least 8 characters.");
    process.exit(1);
  }

  const connected = await connectDB();
  if (!connected) {
    process.exit(1);
  }

  try {
    const existing = await User.findOne({ email });
    if (existing) {
      console.error(`A user with email ${email} already exists.`);
      process.exit(1);
    }

    const admin = await User.create({
      name,
      email,
      password,
      role: "admin",
    });

    console.log(`Admin account created successfully (id: ${admin._id}, email: ${admin.email}).`);
  } finally {
    await mongoose.disconnect();
  }
};

run();
