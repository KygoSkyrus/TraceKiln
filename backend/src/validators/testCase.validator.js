const { z } = require('zod');
const { paginationFields } = require('./common');

const priority = z.enum(['low', 'medium', 'high', 'critical']);
const testType = z.enum(['functional', 'integration', 'regression', 'smoke', 'ui', 'api']);

const stepSchema = z
  .object({
    action: z.string().trim().min(1, 'Step action is required').max(2000),
    expectedResult: z.string().trim().min(1, 'Expected result is required').max(2000),
  })
  .strict();

const tagsSchema = z
  .array(z.string().trim().min(1).max(30))
  .max(20, 'At most 20 tags are allowed')
  .optional()
  .default([]);

const testCaseBodySchema = z
  .object({
    projectId: z.coerce.number().int().positive(),
    title: z.string().trim().min(3, 'Title is too short').max(200),
    description: z.string().trim().max(10000).optional().default(''),
    priority: priority.optional().default('medium'),
    type: testType.optional().default('functional'),
    preconditions: z.string().trim().max(5000).optional().default(''),
    postconditions: z.string().trim().max(5000).optional().default(''),
    tags: tagsSchema,
    steps: z.array(stepSchema).min(1, 'At least one step is required').max(100).optional(),
  })
  .strict();

const testCaseUpdateSchema = z
  .object({
    title: z.string().trim().min(3).max(200).optional(),
    description: z.string().trim().max(10000).optional(),
    priority: priority.optional(),
    type: testType.optional(),
    preconditions: z.string().trim().max(5000).optional(),
    postconditions: z.string().trim().max(5000).optional(),
    tags: z.array(z.string().trim().min(1).max(30)).max(20).optional(),
    steps: z.array(stepSchema).min(1).max(100).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, { message: 'At least one field is required' });

const csvToArray = (value) => {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string' && value.trim()) return value.split(',').map((item) => item.trim());
  return undefined;
};

const testCaseQuerySchema = z
  .object({
    ...paginationFields,
    projectId: z.coerce.number().int().positive().optional(),
    priority: priority.optional(),
    type: testType.optional(),
    tags: z.preprocess(csvToArray, z.array(z.string().max(30)).max(20).optional()),
    suiteId: z.coerce.number().int().positive().optional(),
    q: z.string().trim().max(120).optional(),
    sortBy: z.enum(['created_at', 'updated_at', 'title', 'priority', 'type']).optional(),
  })
  .strict();

const bulkSchema = z
  .object({
    action: z.enum(['delete', 'updatePriority', 'assignToSuite']),
    ids: z.array(z.coerce.number().int().positive()).min(1).max(100),
    priority: priority.optional(),
    suiteId: z.coerce.number().int().positive().optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.action === 'updatePriority' && !data.priority) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['priority'], message: 'priority is required' });
    }
    if (data.action === 'assignToSuite' && !data.suiteId) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['suiteId'], message: 'suiteId is required' });
    }
  });

const exportQuerySchema = z
  .object({
    projectId: z.coerce.number().int().positive(),
    priority: priority.optional(),
    type: testType.optional(),
    tags: z.preprocess(csvToArray, z.array(z.string().max(30)).max(20).optional()),
    suiteId: z.coerce.number().int().positive().optional(),
    q: z.string().trim().max(120).optional(),
    format: z.enum(['csv']).optional().default('csv'),
  })
  .strict();

module.exports = {
  priority,
  testType,
  stepSchema,
  testCaseBodySchema,
  testCaseUpdateSchema,
  testCaseQuerySchema,
  bulkSchema,
  exportQuerySchema,
};
