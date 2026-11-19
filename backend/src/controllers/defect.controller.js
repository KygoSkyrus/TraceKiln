const defectService = require('../services/defect.service');
const asyncHandler = require('../utils/asyncHandler');

const list = asyncHandler(async (req, res) => {
  res.json(await defectService.list(req.user, req.query));
});

const getById = asyncHandler(async (req, res) => {
  res.json({ data: await defectService.getById(req.user, req.params.id) });
});

const create = asyncHandler(async (req, res) => {
  res.status(201).json({ data: await defectService.create(req.user, req.body) });
});

const update = asyncHandler(async (req, res) => {
  res.json({ data: await defectService.update(req.user, req.params.id, req.body) });
});

module.exports = { list, getById, create, update };
