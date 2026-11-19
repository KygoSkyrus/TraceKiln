/**
 * Runs before every test file, so the application modules read test values.
 * dotenv never overrides variables that already exist in process.env.
 */
const path = require('path');

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL || 'postgresql://tcm:tcm@localhost:5432/tcm_test';
process.env.JWT_SECRET = process.env.TEST_JWT_SECRET || 'jest-only-secret-please-ignore-1234';
process.env.JWT_EXPIRES_IN = '1h';
process.env.RATE_LIMIT_ENABLED = 'false';
process.env.CACHE_ENABLED = 'false';
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.UPLOAD_DIR = path.join('uploads', 'test');
process.env.ADMIN_EMAIL = 'admin@test.local';
process.env.ADMIN_PASSWORD = 'Admin@12345';
process.env.ADMIN_NAME = 'Test Admin';
