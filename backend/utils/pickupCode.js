import crypto from "crypto";

const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // Excludes ambiguous 0/O/1/I

/**
 * Generates a cryptographically random, human-readable one-time pickup code
 * in the format RF-XXXX-XXXX.
 */
export const generatePickupCode = () => {
  const bytes = crypto.randomBytes(8);
  let chars = "";
  for (let i = 0; i < 8; i += 1) {
    chars += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return `RF-${chars.slice(0, 4)}-${chars.slice(4, 8)}`;
};

/**
 * Normalizes and hashes a pickup code with SHA-256 for secure storage and lookup.
 */
export const hashPickupCode = (code) => {
  const normalized = String(code || "")
    .trim()
    .toUpperCase();
  return crypto.createHash("sha256").update(normalized).digest("hex");
};
