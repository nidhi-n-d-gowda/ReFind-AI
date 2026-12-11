import { getDbStatus } from "../config/db.js";

/**
 * GET /api/health
 * Returns server health, uptime, environment, and database status.
 */
export const getHealth = (req, res) => {
  res.status(200).json({
    success: true,
    status: "ok",
    service: "refind-ai-backend",
    environment: process.env.NODE_ENV || "development",
    database: getDbStatus(),
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
};
