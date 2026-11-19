const { query, withTransaction } = require('../config/db');

const PUBLIC_COLUMNS = 'id, name, email, role, is_active, created_at';

async function findByEmailWithHash(email) {
  const result = await query(
    `SELECT id, name, email, password_hash, role, is_active, created_at
     FROM users WHERE LOWER(email) = LOWER($1)`,
    [email]
  );
  return result.rows[0] || null;
}

async function findById(id) {
  const result = await query(`SELECT ${PUBLIC_COLUMNS} FROM users WHERE id = $1`, [id]);
  return result.rows[0] || null;
}

async function create({ name, email, passwordHash, role = 'tester' }) {
  const result = await query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, $4) RETURNING ${PUBLIC_COLUMNS}`,
    [name, email, passwordHash, role]
  );
  return result.rows[0];
}

async function list({ limit, offset, role, q }) {
  const params = [];
  const where = [];
  if (role) {
    params.push(role);
    where.push(`role = $${params.length}`);
  }
  if (q) {
    params.push(`%${q}%`);
    where.push(`(name ILIKE $${params.length} OR email ILIKE $${params.length})`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  params.push(limit, offset);
  const result = await query(
    `SELECT ${PUBLIC_COLUMNS} FROM users ${whereSql}
     ORDER BY created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  const countResult = await query(`SELECT COUNT(*) AS total FROM users ${whereSql}`, params.slice(0, -2));
  return { rows: result.rows, total: countResult.rows[0].total };
}

async function listAssignable() {
  const result = await query(
    `SELECT ${PUBLIC_COLUMNS} FROM users
     WHERE is_active = TRUE AND role IN ('admin', 'test-lead', 'tester')
     ORDER BY role, name`
  );
  return result.rows;
}

async function updateRole(id, role) {
  const result = await query(
    `UPDATE users SET role = $2 WHERE id = $1 RETURNING ${PUBLIC_COLUMNS}`,
    [id, role]
  );
  return result.rows[0] || null;
}

async function updateStatus(id, isActive) {
  const result = await query(
    `UPDATE users SET is_active = $2 WHERE id = $1 RETURNING ${PUBLIC_COLUMNS}`,
    [id, isActive]
  );
  return result.rows[0] || null;
}

async function countActiveAdmins() {
  const result = await query("SELECT COUNT(*) AS total FROM users WHERE role = 'admin' AND is_active = TRUE");
  return result.rows[0].total;
}

async function findActiveByIds(ids) {
  if (!ids.length) return [];
  const result = await query(`SELECT ${PUBLIC_COLUMNS} FROM users WHERE id = ANY($1::bigint[]) AND is_active = TRUE`, [
    ids,
  ]);
  return result.rows;
}

async function updatePassword(id, passwordHash) {
  await query('UPDATE users SET password_hash = $2 WHERE id = $1', [id, passwordHash]);
}

module.exports = {
  findByEmailWithHash,
  findById,
  create,
  list,
  listAssignable,
  updateRole,
  updateStatus,
  countActiveAdmins,
  findActiveByIds,
  updatePassword,
  withTransaction,
};
