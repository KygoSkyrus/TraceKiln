/**
 * Creates a disposable `tcm_test` database and applies the real SQL migrations.
 * The suite therefore exercises the same schema as production rather than a
 * hand-maintained test schema.
 */
const fs = require('fs');
const path = require('path');
const { URL } = require('url');
const { Client } = require('pg');

const TEST_DB = process.env.TEST_DB_NAME || 'tcm_test';
const TEST_URL =
  process.env.TEST_DATABASE_URL || `postgresql://tcm:tcm@localhost:5432/${TEST_DB}`;

function maintenanceUrl() {
  const url = new URL(TEST_URL);
  url.pathname = '/postgres';
  return url.toString();
}

function loadMigrations() {
  const directory = path.resolve(__dirname, '../migrations');
  return fs
    .readdirSync(directory)
    .filter((file) => file.endsWith('.sql'))
    .sort()
    .map((file) => {
      const sql = fs.readFileSync(path.join(directory, file), 'utf8');
      return sql.split('-- ==== DOWN ====')[0].trim();
    });
}

module.exports = async function globalSetup() {
  const admin = new Client({ connectionString: maintenanceUrl() });
  await admin.connect();
  try {
    // FORCE terminates stale sessions left behind by a crashed test run.
    await admin.query(`DROP DATABASE IF EXISTS ${TEST_DB} WITH (FORCE)`);
    await admin.query(`CREATE DATABASE ${TEST_DB}`);
  } finally {
    await admin.end();
  }

  const database = new Client({ connectionString: TEST_URL });
  await database.connect();
  try {
    for (const sql of loadMigrations()) {
      await database.query(sql);
    }
  } finally {
    await database.end();
  }
};
