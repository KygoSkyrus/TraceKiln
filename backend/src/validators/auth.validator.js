const { z } = require('zod');
const { ROLES } = require('../utils/permissions');

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[a-z]/, 'Password must contain a lowercase letter')
  .regex(/[A-Z]/, 'Password must contain an uppercase letter')
  .regex(/[0-9]/, 'Password must contain a number')
  .regex(/[^A-Za-z0-9]/, 'Password must contain a special character');

const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
    email: z.string().trim().email().max(255).toLowerCase(),
    password: passwordSchema,
  })
  .strict();

const loginSchema = z
  .object({
    email: z.string().trim().email().max(255).toLowerCase(),
    password: z.string().min(1).max(72),
  })
  .strict();

const updateRoleSchema = z.object({ role: z.enum(ROLES) }).strict();
const updateStatusSchema = z.object({ isActive: z.boolean() }).strict();

module.exports = { registerSchema, loginSchema, updateRoleSchema, updateStatusSchema, passwordSchema };
