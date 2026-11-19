const { query } = require('../config/db');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { roleHasPermission, PERMISSIONS } = require('../utils/permissions');

/** Allows only the listed roles */
function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(ApiError.unauthorized());
    if (!roles.includes(req.user.role)) return next(ApiError.forbidden());
    return next();
  };
}

/** Allows any role whose permission map contains the capability */
function permit(permission) {
  return (req, res, next) => {
    if (!req.user) return next(ApiError.unauthorized());
    if (!roleHasPermission(req.user.role, permission)) {
      return next(ApiError.forbidden(`Your role (${req.user.role}) cannot perform this action`));
    }
    return next();
  };
}

/**
 * admins can access every project. Everyone else must be a project member.
 * used by routes that carry :projectId; services call assertProjectAccess for
 * resources addressed by their own id
 */
const requireProjectAccess = asyncHandler(async (req, res, next) => {
  if (!req.user) throw ApiError.unauthorized();
  if (req.user.role === 'admin') return next();

  const projectId = req.params.projectId || req.body.projectId || req.query.projectId;
  if (!projectId) return next(ApiError.badRequest('projectId is required'));

  const result = await query('SELECT 1 FROM project_members WHERE project_id = $1 AND user_id = $2', [
    projectId,
    req.user.id,
  ]);
  if (result.rows.length === 0) {
    throw ApiError.forbidden('You are not a member of this project');
  }
  return next();
});

module.exports = { authorize, permit, requireProjectAccess, PERMISSIONS };
