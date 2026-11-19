const { z } = require('zod');

const analyticsQuerySchema = z
  .object({
    projectId: z.coerce.number().int().positive().optional(),
    days: z.coerce.number().int().min(1).max(365).optional().default(30),
  })
  .strict();

module.exports = { analyticsQuerySchema };
