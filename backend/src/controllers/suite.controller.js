const suiteService = require('../services/suite.service');
const asyncHandler = require('../utils/asyncHandler');

const list = asyncHandler(async (req, res) => {
  res.json(await suiteService.list(req.user, req.query, req));
});

const getById = asyncHandler(async (req, res) => {
  res.json({ data: await suiteService.getById(req.user, req.params.id) });
});

const create = asyncHandler(async (req, res) => {
  res.status(201).json({ data: await suiteService.create(req.user, req.body) });
});

const update = asyncHandler(async (req, res) => {
  res.json({ data: await suiteService.update(req.user, req.params.id, req.body) });
});

const remove = asyncHandler(async (req, res) => {
  res.json({ data: await suiteService.remove(req.user, req.params.id) });
});

const addCases = asyncHandler(async (req, res) => {
  const cases = await suiteService.addCases(req.user, req.params.id, req.body.testCaseIds);
  res.status(201).json({ data: cases });
});

const removeCase = asyncHandler(async (req, res) => {
  const cases = await suiteService.removeCase(req.user, req.params.id, req.params.testCaseId);
  res.json({ data: cases });
});

const execute = asyncHandler(async (req, res) => {
  res.status(201).json({ data: await suiteService.execute(req.user, req.params.id, req.body) });
});

const report = asyncHandler(async (req, res) => {
  res.json({ data: await suiteService.report(req.user, req.params.id) });
});

module.exports = { list, getById, create, update, remove, addCases, removeCase, execute, report };
