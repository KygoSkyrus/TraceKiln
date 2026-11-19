const env = require('../config/env');
const { getRedis, isRedisReady } = require('../config/redis');

function cacheEnabled() {
  return env.CACHE_ENABLED && isRedisReady();
}

/**
 * Read-through cache helper.
 * Returns { value, hit } and, when a request is supplied, sets X-Cache for dev visibility.
 */
async function getOrSet(key, ttlSeconds, producer, req) {
  if (!cacheEnabled()) {
    if (req && req.res) req.res.setHeader('X-Cache', 'BYPASS');
    return producer();
  }

  try {
    const cached = await getRedis().get(key);
    if (cached !== null) {
      if (req && req.res) req.res.setHeader('X-Cache', 'HIT');
      return JSON.parse(cached);
    }
  } catch {
    // Cache failures must never break a request.
  }

  const value = await producer();
  try {
    await getRedis().set(key, JSON.stringify(value), 'EX', ttlSeconds);
  } catch {
    // Ignore cache write failures.
  }
  if (req && req.res) req.res.setHeader('X-Cache', 'MISS');
  return value;
}

async function deleteKeys(keys) {
  if (!cacheEnabled() || !keys.length) return;
  try {
    await getRedis().del(...keys);
  } catch {
    // ignore
  }
}

/**
 * Deletes all keys matching a prefix. Uses SCAN (never KEYS) so production
 * Redis instances are not blocked.
 */
async function invalidatePattern(pattern) {
  if (!cacheEnabled()) return;
  try {
    const redis = getRedis();
    let cursor = '0';
    do {
      const [next, keys] = await redis.scan(cursor, 'MATCH', pattern, 'COUNT', 200);
      cursor = next;
      if (keys.length) await redis.del(...keys);
    } while (cursor !== '0');
  } catch {
    // ignore
  }
}

async function rememberKey(setKey, member) {
  if (!cacheEnabled()) return;
  try {
    await getRedis().sadd(setKey, member);
    await getRedis().expire(setKey, 60 * 60);
  } catch {
    // ignore
  }
}

async function invalidateSet(setKey) {
  if (!cacheEnabled()) return;
  try {
    const redis = getRedis();
    const members = await redis.smembers(setKey);
    if (members.length) await redis.del(...members);
    await redis.del(setKey);
  } catch {
    // ignore
  }
}

function cacheKey(...parts) {
  return parts.filter((part) => part !== undefined && part !== null && part !== '').join(':');
}

module.exports = {
  getOrSet,
  deleteKeys,
  invalidatePattern,
  rememberKey,
  invalidateSet,
  cacheKey,
  cacheEnabled,
};
