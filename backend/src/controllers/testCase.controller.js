const testCaseService = require('../services/testCase.service');
const asyncHandler = require('../utils/asyncHandler');

const list = asyncHandler(async (req, res) => {
  res.json(await testCaseService.list(req.user, req.query));
});

const getById = asyncHandler(async (req, res) => {
  res.json({ data: await testCaseService.getById(req.user, req.params.id) });
});

const create = asyncHandler(async (req, res) => {
  res.status(201).json({ data: await testCaseService.create(req.user, req.body) });
});

const update = asyncHandler(async (req, res) => {
  res.json({ data: await testCaseService.update(req.user, req.params.id, req.body) });
});

const remove = asyncHandler(async (req, res) => {
  res.json({ data: await testCaseService.remove(req.user, req.params.id) });
});

const bulk = asyncHandler(async (req, res) => {
  res.json({ data: await testCaseService.bulk(req.user, req.body) });
});

const exportCsv = asyncHandler(async (req, res) => {
  const csv = await testCaseService.exportCsv(req.user, req.query);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="test-cases.csv"');
  res.send(csv);
});

module.exports = { list, getById, create, update, remove, bulk, exportCsv };
