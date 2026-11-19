const { z } = require('zod');

const idSchema = z.coerce.number().int().positive();

const idParamSchema = z.object({ id: idSchema });

const paginationFields = {
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  sortBy: z.string().max(40).optional(),
  order: z.enum(['asc', 'desc']).optional(),
};

module.exports = { z, idSchema, idParamSchema, paginationFields };
