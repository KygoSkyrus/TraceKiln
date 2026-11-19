const { z } = require('zod');
const { paginationFields } = require('./common');

const projectStatus = z.enum(['active', 'on_hold', 'archived']);

const projectBodySchema = z
  .object({
    name: z.string().trim().min(2).max(160),
    description: z.string().trim().max(5000).optional().default(''),
    version: z.string().trim().max(40).optional().default('1.0.0'),
    status: projectStatus.optional().default('active'),
  })
  .strict();

const projectUpdateSchema = z
  .object({
    name: z.string().trim().min(2).max(160).optional(),
    description: z.string().trim().max(5000).optional(),
    version: z.string().trim().max(40).optional(),
    status: projectStatus.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, { message: 'At least one field is required' });

const projectQuerySchema = z
  .object({
    ...paginationFields,
    status: projectStatus.optional(),
    q: z.string().trim().max(120).optional(),
    sortBy: z.enum(['created_at', 'updated_at', 'name', 'status']).optional(),
  })
  .strict();

const memberSchema = z.object({ userId: z.coerce.number().int().positive() }).strict();

module.exports = { projectBodySchema, projectUpdateSchema, projectQuerySchema, memberSchema, projectStatus };
