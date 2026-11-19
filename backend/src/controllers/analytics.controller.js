const analyticsService = require('../services/analytics.service');
const asyncHandler = require('../utils/asyncHandler');

const summary = asyncHandler(async (req, res) => {
  res.json({ data: await analyticsService.summary(req.user, req.query, req) });
});

const trends = asyncHandler(async (req, res) => {
  res.json({ data: await analyticsService.trends(req.user, req.query, req) });
});

const byPriority = asyncHandler(async (req, res) => {
  res.json({ data: await analyticsService.byPriority(req.user, req.query, req) });
});

const byTester = asyncHandler(async (req, res) => {
  res.json({ data: await analyticsService.byTester(req.user, req.query, req) });
});

const defects = asyncHandler(async (req, res) => {
  res.json({ data: await analyticsService.defects(req.user, req.query, req) });
});

module.exports = { summary, trends, byPriority, byTester, defects };
