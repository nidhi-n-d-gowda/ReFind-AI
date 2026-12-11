import User from "../models/User.js";
import { generateToken } from "../utils/jwt.js";

const formatUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

/**
 * POST /api/auth/register
 * Registers a new student account. Public admin registration is forbidden.
 */
export const register = async (req, res, next) => {
  try {
    if (req.body?.role && req.body.role !== "student") {
      const error = new Error(
        "Public registration is restricted to student accounts."
      );
      error.statusCode = 403;
      return next(error);
    }

    const { name, email, password } = req.validatedBody;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      const error = new Error("An account with this email already exists.");
      error.statusCode = 409;
      return next(error);
    }

    const user = await User.create({
      name,
      email,
      password,
      role: "student",
    });

    const token = generateToken(user);

    return res.status(201).json({
      success: true,
      message: "Student account registered successfully.",
      token,
      user: formatUser(user),
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/auth/login
 * Authenticates a student or admin using email and password.
 */
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.validatedBody;

    const user = await User.findOne({ email }).select("+password");
    if (!user) {
      const error = new Error("Invalid email or password.");
      error.statusCode = 401;
      return next(error);
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      const error = new Error("Invalid email or password.");
      error.statusCode = 401;
      return next(error);
    }

    const token = generateToken(user);

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      token,
      user: formatUser(user),
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/auth/me
 * Returns the authenticated user's profile.
 */
export const getMe = async (req, res) => {
  return res.status(200).json({
    success: true,
    user: formatUser(req.user),
  });
};
