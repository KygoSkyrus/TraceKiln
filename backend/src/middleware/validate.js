const ApiError = require('../utils/ApiError');

/**
 * Validates req[source] with a Zod schema and replaces it with the parsed,
 * type-coerced value. Unknown keys are stripped by the schemas
 */
function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source] || {});
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
        code: issue.code,
      }));
      return next(ApiError.badRequest('Validation failed', details));
    }
    // repositories consume an offset rather than a page number, deriving it
    // here keeps every paginated endpoint consistent with its schema defaults
    if (
      source === 'query' &&
      result.data.page !== undefined &&
      result.data.limit !== undefined
    ) {
      result.data.offset = (result.data.page - 1) * result.data.limit;
    }
    req[source] = result.data;
    return next();
  };
}

module.exports = validate;
