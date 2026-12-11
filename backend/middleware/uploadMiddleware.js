import multer from "multer";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
    const error = new Error(
      "Unsupported image format. Allowed formats: JPEG, PNG, WebP."
    );
    error.statusCode = 400;
    return cb(error, false);
  }
  return cb(null, true);
};

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
  },
  fileFilter,
});

/**
 * Middleware to handle optional single 'image' file upload and forward
 * Multer errors as 400 Bad Request to the centralized error handler.
 */
export const uploadSingleImage = (req, res, next) => {
  upload.single("image")(req, res, (err) => {
    if (!err) {
      return next();
    }

    if (err instanceof multer.MulterError) {
      const error = new Error(
        err.code === "LIMIT_FILE_SIZE"
          ? "Image size cannot exceed 5 MB."
          : err.message
      );
      error.statusCode = 400;
      return next(error);
    }

    return next(err);
  });
};
