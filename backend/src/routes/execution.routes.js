const express = require('express');
const executionController = require('../controllers/execution.controller');
const { permit } = require('../middleware/rbac');
const validate = require('../middleware/validate');
const { executionLimiter } = require('../middleware/rateLimiters');
const { upload } = require('../middleware/upload');
const {
  assignSchema,
  executionQuerySchema,
  updateExecutionSchema,
  commentSchema,
  historyQuerySchema,
  progressQuerySchema,
  compositeIdSchema,
} = require('../validators/execution.validator');
const { idParamSchema } = require('../validators/common');

const router = express.Router();

router.get('/progress', validate(progressQuerySchema, 'query'), executionController.progress);
router.post(
  '/assign',
  permit('assignTests'),
  executionLimiter,
  validate(assignSchema),
  executionController.assign
);
router.get('/', validate(executionQuerySchema, 'query'), executionController.list);
router.post(
  '/',
  permit('assignTests'),
  executionLimiter,
  validate(assignSchema),
  executionController.assign
);
router.get('/:id/history', validate(idParamSchema, 'params'), validate(historyQuerySchema, 'query'), executionController.history);
router.get('/:id/comments', validate(idParamSchema, 'params'), executionController.listComments);
router.post(
  '/:id/comments',
  permit('executeTests'),
  validate(idParamSchema, 'params'),
  validate(commentSchema),
  executionController.addComment
);
router.get('/:id/attachments', validate(idParamSchema, 'params'), executionController.listAttachments);
router.post(
  '/:id/attachments',
  permit('executeTests'),
  executionLimiter,
  validate(idParamSchema, 'params'),
  upload.single('file'),
  executionController.addAttachment
);
router.get(
  '/:id/attachments/:attachmentId/download',
  validate(compositeIdSchema, 'params'),
  executionController.downloadAttachment
);
router.get('/:id', validate(idParamSchema, 'params'), executionController.getById);
router.patch(
  '/:id',
  permit('executeTests'),
  executionLimiter,
  validate(idParamSchema, 'params'),
  validate(updateExecutionSchema),
  executionController.updateResult
);

module.exports = router;
