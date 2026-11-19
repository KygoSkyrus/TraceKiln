const { query } = require('../config/db');
const { verifyToken } = require('../config/jwt');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

/**
 * verifies the bearer token, loads the current user from the database and
 * rejects deactivated accounts. The DB lookup means role changes and
 * deactivations take effect immediately rather than at token expiry
 */
const authenticate = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw ApiError.unauthorized('Missing or malformed Authorization header');
  }

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    throw ApiError.unauthorized('Invalid or expired token');
  }

  const result = await query(
    'SELECT id, name, email, role, is_active, created_at FROM users WHERE id = $1',
    [payload.sub]
  );
  const user = result.rows[0];
  if (!user) throw ApiError.unauthorized('Account no longer exists');
  if (!user.is_active) throw ApiError.unauthorized('Account is deactivated');

  req.user = user;
  return next();
});

module.exports = authenticate;
