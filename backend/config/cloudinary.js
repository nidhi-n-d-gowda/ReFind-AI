import { v2 as cloudinary } from "cloudinary";

const PLACEHOLDER_VALUES = new Set([
  "your_cloud_name",
  "your_api_key",
  "your_api_secret",
]);

/**
 * Checks whether Cloudinary credentials are configured with non-placeholder values.
 */
export const isCloudinaryConfigured = () => {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

  if (!cloudName || !apiKey || !apiSecret) {
    return false;
  }

  return (
    !PLACEHOLDER_VALUES.has(cloudName) &&
    !PLACEHOLDER_VALUES.has(apiKey) &&
    !PLACEHOLDER_VALUES.has(apiSecret)
  );
};

const configureCloudinary = () => {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME?.trim(),
    api_key: process.env.CLOUDINARY_API_KEY?.trim(),
    api_secret: process.env.CLOUDINARY_API_SECRET?.trim(),
    secure: true,
  });
};

/**
 * Uploads an image buffer to Cloudinary using upload_stream.
 */
export const uploadImageBuffer = (buffer, folder = "refind-ai/items") => {
  if (!isCloudinaryConfigured()) {
    const error = new Error(
      "Cloudinary image storage is not configured in environment variables."
    );
    error.statusCode = 503;
    throw error;
  }

  configureCloudinary();

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
        transformation: [{ quality: "auto", fetch_format: "auto" }],
      },
      (error, result) => {
        if (error) {
          const uploadErr = new Error("Failed to upload image to Cloudinary.");
          uploadErr.statusCode = 502;
          return reject(uploadErr);
        }
        return resolve({
          imageUrl: result.secure_url,
          imagePublicId: result.public_id,
        });
      }
    );

    stream.end(buffer);
  });
};

/**
 * Deletes an image from Cloudinary by public_id (best-effort).
 */
export const deleteCloudinaryImage = async (publicId) => {
  if (!publicId || !isCloudinaryConfigured()) {
    return;
  }

  try {
    configureCloudinary();
    await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
  } catch (error) {
    console.warn(`[Cloudinary] Failed to delete image (${publicId}): ${error.message}`);
  }
};
