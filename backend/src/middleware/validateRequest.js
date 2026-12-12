import { AppError } from './errorHandler.js';

/**
 * Validates req.body against a Zod schema and replaces req.body with parsed/trimmed output.
 */
export function validateBody(schema) {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const details = parsed.error.issues.map((issue) => ({
        field: issue.path.join('.') || 'body',
        message: issue.message,
      }));
      return next(new AppError(400, 'Validation failed', details));
    }
    req.body = parsed.data;
    return next();
  };
}
