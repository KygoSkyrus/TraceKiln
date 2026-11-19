const express = require('express');
const testCaseController = require('../controllers/testCase.controller');
const { permit } = require('../middleware/rbac');
const validate = require('../middleware/validate');
const { testCaseLimiter } = require('../middleware/rateLimiters');
const {
  testCaseBodySchema,
  testCaseUpdateSchema,
  testCaseQuerySchema,
  bulkSchema,
  exportQuerySchema,
} = require('../validators/testCase.validator');
const { idParamSchema } = require('../validators/common');

const router = express.Router();

// Specific routes must be declared before /:id.
router.get('/export', validate(exportQuerySchema, 'query'), testCaseController.exportCsv);
router.post(
  '/bulk',
  permit('manageTestCases'),
  testCaseLimiter,
  validate(bulkSchema),
  testCaseController.bulk
);
router.get('/', validate(testCaseQuerySchema, 'query'), testCaseController.list);
router.post(
  '/',
  permit('manageTestCases'),
  testCaseLimiter,
  validate(testCaseBodySchema),
  testCaseController.create
);
router.get('/:id', validate(idParamSchema, 'params'), testCaseController.getById);
router.put(
  '/:id',
  permit('manageTestCases'),
  testCaseLimiter,
  validate(idParamSchema, 'params'),
  validate(testCaseUpdateSchema),
  testCaseController.update
);
router.delete(
  '/:id',
  permit('manageTestCases'),
  testCaseLimiter,
  validate(idParamSchema, 'params'),
  testCaseController.remove
);

module.exports = router;
