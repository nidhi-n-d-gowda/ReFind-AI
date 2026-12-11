import mongoose from "mongoose";

const DB_STATES = {
  0: "disconnected",
  1: "connected",
  2: "connecting",
  3: "disconnecting",
};

/**
 * Returns the current Mongoose connection state as a human-readable string.
 */
export const getDbStatus = () => {
  return DB_STATES[mongoose.connection.readyState] ?? "unknown";
};

/**
 * Connects to MongoDB using MONGO_URI from environment variables.
 * Never logs connection strings or credentials.
 */
export const connectDB = async () => {
  const mongoUri = process.env.MONGO_URI?.trim();

  if (!mongoUri) {
    console.warn(
      "[DB] MONGO_URI is not set in environment variables. Running without a database connection."
    );
    return false;
  }

  try {
    const conn = await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 10000,
    });
    console.log(
      `[DB] MongoDB Atlas connected (host: ${conn.connection.host}, db: ${conn.connection.name})`
    );

    mongoose.connection.on("error", (err) => {
      console.error(`[DB] MongoDB runtime error: ${err.message}`);
    });

    mongoose.connection.on("disconnected", () => {
      console.warn("[DB] MongoDB disconnected.");
    });

    return true;
  } catch (error) {
    console.error(`[DB] MongoDB connection failed: ${error.message}`);
    return false;
  }
};
