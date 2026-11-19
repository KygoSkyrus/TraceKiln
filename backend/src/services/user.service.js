const userRepository = require('../repositories/user.repository');
const ApiError = require('../utils/ApiError');
const { paginationMeta } = require('../utils/pagination');

async function list(query) {
  const { rows, total } = await userRepository.list(query);
  return { data: rows, meta: paginationMeta({ page: query.page, limit: query.limit, total }) };
}

async function listAssignable() {
  return userRepository.listAssignable();
}

async function updateRole(id, role, actor) {
  const target = await userRepository.findById(id);
  if (!target) throw ApiError.notFound('User not found');

  if (target.role === 'admin' && role !== 'admin') {
    const admins = await userRepository.countActiveAdmins();
    if (admins <= 1 && target.is_active) {
      throw ApiError.badRequest('Cannot demote the last active administrator');
    }
  }
  if (actor.id === target.id && role !== 'admin') {
    throw ApiError.badRequest('You cannot change your own role');
  }

  return userRepository.updateRole(id, role);
}

async function updateStatus(id, isActive, actor) {
  const target = await userRepository.findById(id);
  if (!target) throw ApiError.notFound('User not found');
  if (actor.id === target.id && !isActive) {
    throw ApiError.badRequest('You cannot deactivate your own account');
  }
  if (target.role === 'admin' && !isActive) {
    const admins = await userRepository.countActiveAdmins();
    if (admins <= 1) throw ApiError.badRequest('Cannot deactivate the last active administrator');
  }
  return userRepository.updateStatus(id, isActive);
}

module.exports = { list, listAssignable, updateRole, updateStatus };
