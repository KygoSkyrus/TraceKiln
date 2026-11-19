const rateLimitModule = require('express-rate-limit');
const { RedisStore } = require('rate-limit-redis');
const env = require('../config/env');
const { getRedis, isRedisReady } = require('../config/redis');

const rateLimit = rateLimitModule.rateLimit || rateLimitModule;
// ipKeyGenerator exists in newer express-rate-limit releases; keep a fallback.
const ipKeyGenerator = rateLimitModule.ipKeyGenerator || ((ip) => ip);

function makeStore(prefix) {
  if (!getRedis() || !isRedisReady()) return undefined;
  return new RedisStore({
    prefix,
    sendCommand: (...args) => getRedis().call(...args),
  });
}

function createLimiter({ windowMs, max, prefix, keyByUser = false, message }) {
  const maxFromEnv = Number.parseInt(process.env[`RATE_LIMIT_${prefix.toUpperCase()}_MAX`], 10);
  const limit = Number.isFinite(maxFromEnv) ? maxFromEnv : max;

  const build = () =>
    rateLimit({
      windowMs,
      limit,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      skip: () => !env.RATE_LIMIT_ENABLED,
      keyGenerator: (req) =>
        keyByUser && req.user ? `user:${req.user.id}` : ipKeyGenerator(req.ip || req.socket.remoteAddress),
      handler: (req, res) => {
        res.status(429).json({
          error: {
            code: 'RATE_LIMITED',
            message: message || 'Too many requests. Please try again later.',
          },
        });
      },
      //never take the API down if redis becomes unavailable
      passOnStoreError: true,
      store: makeStore(`rl:${prefix}:`),
    });

  // created at app initialisation (never inside a request handler)
  let instance = build();
  const middleware = (req, res, next) => instance(req, res, next);
  // Called once after Redis connects so the distributed store is used
  middleware.rebuild = () => {
    instance = build();
  };
  return middleware;
}

// Limits come from §6 of the implementation plan. Env overrides support demos/tests.
const authLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  prefix: 'auth',
  message: 'Too many authentication attempts. Try again in 15 minutes.',
});

const testCaseLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  max: 100,
  prefix: 'testcases',
  keyByUser: true,
});

const executionLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  max: 200,
  prefix: 'executions',
  keyByUser: true,
});

const analyticsLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  max: 50,
  prefix: 'analytics',
  keyByUser: true,
});

/** Rebuild limiters after Redis is connected, before the HTTP server listens. */
function initRateLimiters() {
  for (const limiter of [authLimiter, testCaseLimiter, executionLimiter, analyticsLimiter]) {
    limiter.rebuild();
  }
}

module.exports = {
  authLimiter,
  testCaseLimiter,
  executionLimiter,
  analyticsLimiter,
  createLimiter,
  initRateLimiters,
};
