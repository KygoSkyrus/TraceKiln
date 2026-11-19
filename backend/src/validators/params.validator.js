const { z } = require('zod');

const projectIdParamSchema = z.object({ id: z.coerce.number().int().positive() });
const memberParamSchema = z.object({
  id: z.coerce.number().int().positive(),
  userId: z.coerce.number().int().positive(),
});

module.exports = { projectIdParamSchema, memberParamSchema };
