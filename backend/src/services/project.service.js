const projectRepository = require('../repositories/project.repository');
const userRepository = require('../repositories/user.repository');
const ApiError = require('../utils/ApiError');
const { paginationMeta } = require('../utils/pagination');
const { getOrSet } = require('../utils/cache');
const { assertProjectAccess } = require('./access.service');
const { invalidateProject } = require('./cacheInvalidation.service');

async function list(user, query) {
  const { rows, total } = await projectRepository.list({ user, ...query });
  return { data: rows, meta: paginationMeta({ page: query.page, limit: query.limit, total }) };
}

async function getById(user, id, req) {
  await assertProjectAccess(user, id);
  const project = await getOrSet(`project:${id}`, 3600, () => projectRepository.findById(id), req);
  if (!project) throw ApiError.notFound('Project not found');
  const members = await projectRepository.listMembers(id);
  return { ...project, members };
}

async function listMembers(user, id) {
  await assertProjectAccess(user, id);
  return projectRepository.listMembers(id);
}

async function create(user, payload) {
  const project = await projectRepository.create(null, {
    ...payload,
    createdBy: user.id,
  });
  // The creator always becomes a member, including admins.
  await projectRepository.addMember(project.id, user.id);
  return projectRepository.findById(project.id);
}

async function update(user, id, payload) {
  await assertProjectAccess(user, id);
  const updated = await projectRepository.update(id, payload);
  if (!updated) throw ApiError.notFound('Project not found');
  await invalidateProject(id);
  return projectRepository.findById(id);
}

async function addMember(user, projectId, userId) {
  await assertProjectAccess(user, projectId);
  const member = await userRepository.findById(userId);
  if (!member) throw ApiError.notFound('User not found');
  if (!member.is_active) throw ApiError.badRequest('Cannot add a deactivated user to a project');
  await projectRepository.addMember(projectId, userId);
  await invalidateProject(projectId);
  return projectRepository.listMembers(projectId);
}

async function removeMember(user, projectId, userId) {
  await assertProjectAccess(user, projectId);
  const memberCount = await projectRepository.countMembers(projectId);
  if (memberCount <= 1) throw ApiError.badRequest('A project must keep at least one member');
  const removed = await projectRepository.removeMember(projectId, userId);
  if (!removed) throw ApiError.notFound('User is not a member of this project');
  await invalidateProject(projectId);
  return projectRepository.listMembers(projectId);
}

module.exports = { list, getById, listMembers, create, update, addMember, removeMember };
