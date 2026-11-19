const app = require('./app');
const env = require('./config/env');
const { pool, closePool } = require('./config/db');
const { connectRedis, closeRedis } = require('./config/redis');
const { initRateLimiters } = require('./middleware/rateLimiters');

let server;

async function start() {
  try {
    await pool.query('SELECT 1');
    console.log('PostgreSQL connected');
  } catch (err) {
    console.error('Could not connect to PostgreSQL:', err.message);
    console.error('Is docker compose up -d running and DATABASE_URL correct?');
    process.exit(1);
  }

  await connectRedis();
  initRateLimiters();

  server = app.listen(env.PORT, () => {
    console.log(`TCM API listening on http://localhost:${env.PORT}`);
    console.log(`API docs: http://localhost:${env.PORT}/api-docs`);
  });
}

async function shutdown(signal) {
  console.log(`\n${signal} received, shutting down gracefully...`);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await Promise.allSettled([closePool(), closeRedis()]);
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

start();
