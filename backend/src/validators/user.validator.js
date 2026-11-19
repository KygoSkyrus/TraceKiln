const { z } = require('zod');
const { paginationFields } = require('./common');
const { ROLES } = require('../utils/permissions');

const userQuerySchema = z
  .object({
    ...paginationFields,
    role: z.enum(ROLES).optional(),
    q: z.string().trim().max(120).optional(),
  })
  .strict();

module.exports = { userQuerySchema };
