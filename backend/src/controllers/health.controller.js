const { healthCheck } = require('../config/db');
const { isRedisReady } = require('../config/redis');
const asyncHandler = require('../utils/asyncHandler');

const health = asyncHandler(async (req, res) => {
  let database = 'down';
  try {
    await healthCheck();
    database = 'up';
  } catch {
    database = 'down';
  }
  const redis = isRedisReady() ? 'up' : 'down';
  const ok = database === 'up';
  res.status(ok ? 200 : 503).json({
    status: ok ? 'ok' : 'unavailable',
    database,
    redis,
    timestamp: new Date().toISOString(),
  });
});

module.exports = { health };
