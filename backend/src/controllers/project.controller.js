const projectService = require('../services/project.service');
const asyncHandler = require('../utils/asyncHandler');

const list = asyncHandler(async (req, res) => {
  res.json(await projectService.list(req.user, req.query));
});

const getById = asyncHandler(async (req, res) => {
  res.json({ data: await projectService.getById(req.user, req.params.id, req) });
});

const create = asyncHandler(async (req, res) => {
  res.status(201).json({ data: await projectService.create(req.user, req.body) });
});

const update = asyncHandler(async (req, res) => {
  res.json({ data: await projectService.update(req.user, req.params.id, req.body) });
});

const listMembers = asyncHandler(async (req, res) => {
  res.json({ data: await projectService.listMembers(req.user, req.params.id) });
});

const addMember = asyncHandler(async (req, res) => {
  const members = await projectService.addMember(req.user, req.params.id, req.body.userId);
  res.status(201).json({ data: members });
});

const removeMember = asyncHandler(async (req, res) => {
  const members = await projectService.removeMember(req.user, req.params.id, req.params.userId);
  res.json({ data: members });
});

module.exports = { list, getById, create, update, listMembers, addMember, removeMember };
