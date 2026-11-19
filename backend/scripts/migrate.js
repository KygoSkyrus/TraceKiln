const fs = require('fs');
const path = require('path');
const { pool } = require('../src/config/db');

const MIGRATIONS_DIR = path.resolve(__dirname, '../migrations');
const DOWN_MARKER = '-- ==== DOWN ====';

function loadMigrations() {
  return fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((file) => file.endsWith('.sql'))
    .sort()
    .map((file) => {
      const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
      const [up, down] = sql.split(DOWN_MARKER);
      return { name: file, up: up.trim(), down: (down || '').trim() };
    });
}

async function ensureMigrationsTable() {
  await pool.query(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
       name VARCHAR(255) PRIMARY KEY,
       applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
     )`
  );
}

async function appliedNames() {
  const result = await pool.query('SELECT name FROM schema_migrations ORDER BY name');
  return result.rows.map((row) => row.name);
}

async function up() {
  await ensureMigrationsTable();
  const applied = new Set(await appliedNames());
  const migrations = loadMigrations();
  let count = 0;

  for (const migration of migrations) {
    if (applied.has(migration.name)) continue;
    console.log(`Applying ${migration.name}`);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(migration.up);
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [migration.name]);
      await client.query('COMMIT');
      count += 1;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  console.log(count === 0 ? 'Database already up to date.' : `Applied ${count} migration(s).`);
}

async function down() {
  await ensureMigrationsTable();
  const applied = await appliedNames();
  if (applied.length === 0) {
    console.log('Nothing to roll back.');
    return;
  }
  const lastName = applied[applied.length - 1];
  const migration = loadMigrations().find((m) => m.name === lastName);
  if (!migration || !migration.down) {
    throw new Error(`Migration ${lastName} has no DOWN section.`);
  }
  console.log(`Rolling back ${lastName}`);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(migration.down);
    await client.query('DELETE FROM schema_migrations WHERE name = $1', [lastName]);
    await client.query('COMMIT');
    console.log('Rolled back 1 migration.');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function main() {
  const direction = process.argv[2] || 'up';
  if (!['up', 'down'].includes(direction)) {
    console.error('Usage: node scripts/migrate.js [up|down]');
    process.exit(1);
  }
  try {
    await (direction === 'up' ? up() : down());
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Migration failed:', err.message);
  process.exit(1);
});
