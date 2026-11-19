const { z } = require('zod');
const { paginationFields } = require('./common');

const executionStatus = z.enum(['pending', 'pass', 'fail', 'blocked', 'skipped']);
const resultStatus = z.enum(['pass', 'fail', 'blocked', 'skipped']);

const assignSchema = z
  .object({
    testCaseIds: z.array(z.coerce.number().int().positive()).min(1).max(100),
    assignedTo: z.coerce.number().int().positive(),
    suiteId: z.coerce.number().int().positive().optional(),
  })
  .strict();

const executionQuerySchema = z
  .object({
    ...paginationFields,
    projectId: z.coerce.number().int().positive().optional(),
    status: executionStatus.optional(),
    assignedTo: z.union([z.literal('me'), z.coerce.number().int().positive()]).optional(),
    testCaseId: z.coerce.number().int().positive().optional(),
    suiteId: z.coerce.number().int().positive().optional(),
    runId: z.string().uuid().optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    sortBy: z.enum(['created_at', 'executed_at', 'status']).optional(),
  })
  .strict();

const updateExecutionSchema = z
  .object({
    status: resultStatus,
    comment: z.string().trim().max(5000).optional().default(''),
  })
  .strict();

const commentSchema = z.object({ body: z.string().trim().min(1).max(2000) }).strict();

const historyQuerySchema = z
  .object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
  })
  .strict();

const progressQuerySchema = z
  .object({
    projectId: z.coerce.number().int().positive().optional(),
    suiteId: z.coerce.number().int().positive().optional(),
    runId: z.string().uuid().optional(),
  })
  .strict();

const compositeIdSchema = z.object({
  id: z.coerce.number().int().positive(),
  attachmentId: z.coerce.number().int().positive().optional(),
  commentId: z.coerce.number().int().positive().optional(),
});

module.exports = {
  executionStatus,
  resultStatus,
  assignSchema,
  executionQuerySchema,
  updateExecutionSchema,
  commentSchema,
  historyQuerySchema,
  progressQuerySchema,
  compositeIdSchema,
};
