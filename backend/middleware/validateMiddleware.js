/**
 * Validates req.body against a Zod schema and forwards formatted 400 errors
 * to the centralized error handler.
 */
export const validateBody = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);

  if (!result.success) {
    const error = new Error("Validation failed");
    error.statusCode = 400;
    error.errors = result.error.issues.map((issue) => ({
      field: issue.path.join(".") || "body",
      message: issue.message,
    }));
    return next(error);
  }

  req.validatedBody = result.data;
  return next();
};
