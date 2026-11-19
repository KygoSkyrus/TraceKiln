const express = require('express');
const analyticsController = require('../controllers/analytics.controller');
const { permit } = require('../middleware/rbac');
const validate = require('../middleware/validate');
const { analyticsLimiter } = require('../middleware/rateLimiters');
const { analyticsQuerySchema } = require('../validators/analytics.validator');

const router = express.Router();

router.use(permit('viewAnalytics'), analyticsLimiter, validate(analyticsQuerySchema, 'query'));

router.get('/summary', analyticsController.summary);
router.get('/trends', analyticsController.trends);
router.get('/by-priority', analyticsController.byPriority);
router.get('/by-tester', analyticsController.byTester);
router.get('/defects', analyticsController.defects);

module.exports = router;
