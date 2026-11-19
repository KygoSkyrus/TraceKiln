const userService = require('../services/user.service');
const asyncHandler = require('../utils/asyncHandler');

const list = asyncHandler(async (req, res) => {
  res.json(await userService.list(req.query));
});

const listAssignable = asyncHandler(async (req, res) => {
  res.json({ data: await userService.listAssignable() });
});

const updateRole = asyncHandler(async (req, res) => {
  const user = await userService.updateRole(req.params.id, req.body.role, req.user);
  res.json({ data: user });
});

const updateStatus = asyncHandler(async (req, res) => {
  const user = await userService.updateStatus(req.params.id, req.body.isActive, req.user);
  res.json({ data: user });
});

module.exports = { list, listAssignable, updateRole, updateStatus };
