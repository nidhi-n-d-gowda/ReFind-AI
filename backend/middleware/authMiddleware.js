import User from "../models/User.js";
import { verifyToken } from "../utils/jwt.js";

/**
 * Verifies the Bearer JWT from the Authorization header and attaches
 * the authenticated user (without password) to req.user.
 */
export const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      const error = new Error("Authentication required. Missing Bearer token.");
      error.statusCode = 401;
      return next(error);
    }

    const token = authHeader.split(" ")[1]?.trim();
    if (!token) {
      const error = new Error("Authentication required. Empty token.");
      error.statusCode = 401;
      return next(error);
    }

    const decoded = verifyToken(token);
    const user = await User.findById(decoded.sub);

    if (!user) {
      const error = new Error("User associated with this token no longer exists.");
      error.statusCode = 401;
      return next(error);
    }

    req.user = user;
    return next();
  } catch (err) {
    if (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError") {
      const error = new Error("Invalid or expired authentication token.");
      error.statusCode = 401;
      return next(error);
    }
    return next(err);
  }
};

/**
 * Restricts route access to users with one of the allowed roles.
 */
export const authorizeRoles = (...allowedRoles) => (req, res, next) => {
  if (!req.user || !allowedRoles.includes(req.user.role)) {
    const error = new Error("Forbidden: insufficient permissions.");
    error.statusCode = 403;
    return next(error);
  }
  return next();
};
