const express = require('express');
const suiteController = require('../controllers/suite.controller');
const { permit } = require('../middleware/rbac');
const validate = require('../middleware/validate');
const { executionLimiter } = require('../middleware/rateLimiters');
const {
  suiteBodySchema,
  suiteUpdateSchema,
  suiteQuerySchema,
  suiteCasesSchema,
  suiteExecuteSchema,
} = require('../validators/suite.validator');
const { idParamSchema } = require('../validators/common');
const { z } = require('zod');

const suiteCaseParamSchema = z.object({
  id: z.coerce.number().int().positive(),
  testCaseId: z.coerce.number().int().positive(),
});

const router = express.Router();

router.get('/', validate(suiteQuerySchema, 'query'), suiteController.list);
router.post('/', permit('manageTestCases'), validate(suiteBodySchema), suiteController.create);
router.get('/:id', validate(idParamSchema, 'params'), suiteController.getById);
router.put(
  '/:id',
  permit('manageTestCases'),
  validate(idParamSchema, 'params'),
  validate(suiteUpdateSchema),
  suiteController.update
);
router.delete(
  '/:id',
  permit('manageTestCases'),
  validate(idParamSchema, 'params'),
  suiteController.remove
);
router.post(
  '/:id/cases',
  permit('manageTestCases'),
  validate(idParamSchema, 'params'),
  validate(suiteCasesSchema),
  suiteController.addCases
);
router.delete(
  '/:id/cases/:testCaseId',
  permit('manageTestCases'),
  validate(suiteCaseParamSchema, 'params'),
  suiteController.removeCase
);
router.post(
  '/:id/execute',
  permit('executeTests'),
  executionLimiter,
  validate(idParamSchema, 'params'),
  validate(suiteExecuteSchema),
  suiteController.execute
);
router.get('/:id/report', validate(idParamSchema, 'params'), suiteController.report);

module.exports = router;
