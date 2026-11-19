const { z } = require('zod');
const { paginationFields } = require('./common');

const suiteBodySchema = z
  .object({
    projectId: z.coerce.number().int().positive(),
    name: z.string().trim().min(2).max(160),
    description: z.string().trim().max(5000).optional().default(''),
  })
  .strict();

const suiteUpdateSchema = z
  .object({
    name: z.string().trim().min(2).max(160).optional(),
    description: z.string().trim().max(5000).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, { message: 'At least one field is required' });

const suiteQuerySchema = z
  .object({
    ...paginationFields,
    projectId: z.coerce.number().int().positive().optional(),
    q: z.string().trim().max(120).optional(),
    sortBy: z.enum(['created_at', 'updated_at', 'name']).optional(),
  })
  .strict();

const suiteCasesSchema = z
  .object({
    testCaseIds: z.array(z.coerce.number().int().positive()).min(1).max(100),
  })
  .strict();

const suiteExecuteSchema = z
  .object({
    assignedTo: z.coerce.number().int().positive().optional(),
  })
  .strict();

module.exports = { suiteBodySchema, suiteUpdateSchema, suiteQuerySchema, suiteCasesSchema, suiteExecuteSchema };
