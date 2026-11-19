const { z } = require('zod');
const { paginationFields } = require('./common');

const severity = z.enum(['low', 'medium', 'high', 'critical']);
const defectStatus = z.enum(['open', 'in_progress', 'resolved', 'closed', 'reopened']);

const defectBodySchema = z
  .object({
    projectId: z.coerce.number().int().positive(),
    executionId: z.coerce.number().int().positive().optional(),
    testCaseId: z.coerce.number().int().positive().optional(),
    title: z.string().trim().min(5).max(240),
    description: z.string().trim().max(10000).optional().default(''),
    severity: severity.optional().default('medium'),
    status: defectStatus.optional().default('open'),
  })
  .strict();

const defectQuerySchema = z
  .object({
    ...paginationFields,
    projectId: z.coerce.number().int().positive().optional(),
    severity: severity.optional(),
    status: defectStatus.optional(),
    testCaseId: z.coerce.number().int().positive().optional(),
    q: z.string().trim().max(120).optional(),
    sortBy: z.enum(['created_at', 'severity', 'status']).optional(),
  })
  .strict();

const updateDefectSchema = z
  .object({
    title: z.string().trim().min(5).max(240).optional(),
    description: z.string().trim().max(10000).optional(),
    severity: severity.optional(),
    status: defectStatus.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, { message: 'At least one field is required' });

module.exports = { severity, defectStatus, defectBodySchema, defectQuerySchema, updateDefectSchema };
