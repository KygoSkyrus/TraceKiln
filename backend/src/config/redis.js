const Redis = require('ioredis');
const env = require('./env');

let redis = null;
let redisReady = false;

if (!env.isTest || process.env.REDIS_URL_TEST) {
  redis = new Redis(env.REDIS_URL, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    retryStrategy: (times) => Math.min(times * 500, 3000),
  });

  redis.on('ready', () => {
    redisReady = true;
    if (!env.isTest) console.log('Redis connected');
  });
  redis.on('end', () => {
    redisReady = false;
  });
  redis.on('error', (err) => {
    redisReady = false;
    if (!env.isTest) console.warn('Redis unavailable:', err.message);
  });
}

async function connectRedis() {
  if (!redis) return false;
  try {
    if (redis.status === 'wait') await redis.connect();
    redisReady = true;
    return true;
  } catch (err) {
    redisReady = false;
    console.warn('Could not connect to Redis (cache and distributed rate limits disabled):', err.message);
    return false;
  }
}

function getRedis() {
  return redis;
}

function isRedisReady() {
  return Boolean(redis && redisReady && redis.status === 'ready');
}

async function closeRedis() {
  if (!redis) return;
  try {
    await redis.quit();
  } catch {
    redis.disconnect();
  }
}

module.exports = { redis, getRedis, connectRedis, isRedisReady, closeRedis };
