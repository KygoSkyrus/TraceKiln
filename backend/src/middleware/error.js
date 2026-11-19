const ApiError = require('../utils/ApiError');

const SKIP_KEYS = new Set([
  'password',
  'currentPassword',
  'newPassword',
  'confirmPassword',
  'password_hash',
  'passwordHash',
]);

function sanitizeValue(value, key, depth = 0) {
  if (depth > 8) return value;
  if (typeof value === 'string') {
    if (SKIP_KEYS.has(key)) return value;
    return value.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '').replace(/javascript:/gi, '');
  }
  if (Array.isArray(value)) return value.map((item) => sanitizeValue(item, key, depth + 1));
  if (value && typeof value === 'object') {
    const output = {};
    for (const [childKey, childValue] of Object.entries(value)) {
      output[childKey] = sanitizeValue(childValue, childKey, depth + 1);
    }
    return output;
  }
  return value;
}

/**
 *defence-in-depth XSS sanitisation for JSON bodies. the authoritative
 * sanitisation happens in the service layer before writes.
 */
function sanitizeBody(req, res, next) {
  if (req.path.startsWith('/auth/')) return next();
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    req.body = sanitizeValue(req.body, '');
  }
  return next();
}

function notFound(req, res, next) {
  next(ApiError.notFound(`Route ${req.method} ${req.originalUrl} not found`));
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let status = err.status || 500;
  let code = err.code || 'INTERNAL_ERROR';
  let message = err.message || 'Internal server error';
  let details = err.details;

  if (err.name === 'MulterError') {
    status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    code = err.code === 'LIMIT_FILE_SIZE' ? 'FILE_TOO_LARGE' : 'UPLOAD_ERROR';
    message = err.code === 'LIMIT_FILE_SIZE' ? 'File is larger than the allowed size' : err.message;
  }

  //translate common postgreSQL constraint errors into useful API responses.
  if (err.code === '23505') {
    status = 409;
    code = 'CONFLICT';
    message = 'A record with those values already exists';
  } else if (err.code === '23503') {
    status = 409;
    code = 'REFERENCE_ERROR';
    message = 'The record is referenced by other data or refers to a missing record';
  } else if (err.code === '22P02' || err.code === '23514') {
    status = 400;
    code = 'VALIDATION_ERROR';
    message = 'One or more values are invalid';
  }

  if (status >= 500) {
    console.error(`[${req.method} ${req.originalUrl}]`, err);
    if (process.env.NODE_ENV === 'production') message = 'Internal server error';
  }

  res.status(status).json({
    error: {
      code,
      message,
      ...(details ? { details } : {}),
      ...(process.env.NODE_ENV === 'development' && status >= 500 ? { stack: err.stack } : {}),
    },
  });
}

module.exports = { sanitizeBody, notFound, errorHandler };
