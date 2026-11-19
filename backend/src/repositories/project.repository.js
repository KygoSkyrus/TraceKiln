const { query } = require('../config/db');

function scopeFilter(user, params) {
  if (user.role === 'admin') return '';
  params.push(user.id);
  return `EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.user_id = $${params.length})`;
}

async function list({ user, limit, offset, status, q, sortBy = 'created_at', order = 'desc' }) {
  const params = [];
  const conditions = [scopeFilter(user, params)].filter(Boolean);
  if (status) {
    params.push(status);
    conditions.push(`p.status = $${params.length}`);
  }
  if (q) {
    params.push(`%${q}%`);
    conditions.push(`(p.name ILIKE $${params.length} OR p.description ILIKE $${params.length})`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const sortColumn = ['created_at', 'updated_at', 'name', 'status'].includes(sortBy) ? sortBy : 'created_at';
  const direction = order === 'asc' ? 'ASC' : 'DESC';

  const queryParams = [...params, limit, offset];
  const result = await query(
    `SELECT p.*,
            (SELECT COUNT(*) FROM project_members pm2 WHERE pm2.project_id = p.id) AS member_count,
            (SELECT COUNT(*) FROM test_cases tc WHERE tc.project_id = p.id) AS test_case_count,
            (SELECT COUNT(*) FROM test_suites ts WHERE ts.project_id = p.id) AS suite_count
     FROM projects p ${where}
     ORDER BY p.${sortColumn} ${direction} NULLS LAST
     LIMIT $${queryParams.length - 1} OFFSET $${queryParams.length}`,
    queryParams
  );
  const countResult = await query(`SELECT COUNT(*) AS total FROM projects p ${where}`, params);
  return { rows: result.rows, total: countResult.rows[0].total };
}

async function findById(id) {
  const result = await query(
    `SELECT p.*, u.name AS created_by_name,
            (SELECT COUNT(*) FROM project_members pm WHERE pm.project_id = p.id) AS member_count,
            (SELECT COUNT(*) FROM test_cases tc WHERE tc.project_id = p.id) AS test_case_count
     FROM projects p JOIN users u ON u.id = p.created_by WHERE p.id = $1`,
    [id]
  );
  return result.rows[0] || null;
}

async function isMember(projectId, userId) {
  const result = await query('SELECT 1 FROM project_members WHERE project_id = $1 AND user_id = $2', [
    projectId,
    userId,
  ]);
  return result.rows.length > 0;
}

async function listMembers(projectId) {
  const result = await query(
    `SELECT u.id, u.name, u.email, u.role, u.is_active, pm.created_at AS joined_at
     FROM project_members pm JOIN users u ON u.id = pm.user_id
     WHERE pm.project_id = $1 ORDER BY u.name`,
    [projectId]
  );
  return result.rows;
}

async function create(client, { name, description, version, status, createdBy }) {
  const executor = client || { query };
  const result = await executor.query(
    `INSERT INTO projects (name, description, version, status, created_by)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [name, description, version, status, createdBy]
  );
  return result.rows[0];
}

async function update(id, data) {
  const fields = [];
  const params = [];
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined) continue;
    params.push(value);
    fields.push(`${key} = $${params.length}`);
  }
  if (!fields.length) return findById(id);
  params.push(id);
  const result = await query(
    `UPDATE projects SET ${fields.join(', ')}, updated_at = NOW() WHERE id = $${params.length} RETURNING *`,
    params
  );
  return result.rows[0] || null;
}

async function addMember(projectId, userId) {
  await query(
    'INSERT INTO project_members (project_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
    [projectId, userId]
  );
}

async function removeMember(projectId, userId) {
  const result = await query('DELETE FROM project_members WHERE project_id = $1 AND user_id = $2', [
    projectId,
    userId,
  ]);
  return result.rowCount > 0;
}

async function accessibleProjectIds(user) {
  if (user.role === 'admin') return null;
  const result = await query('SELECT project_id FROM project_members WHERE user_id = $1', [user.id]);
  return result.rows.map((row) => row.project_id);
}

async function countMembers(projectId) {
  const result = await query('SELECT COUNT(*) AS total FROM project_members WHERE project_id = $1', [projectId]);
  return result.rows[0].total;
}

module.exports = {
  list,
  findById,
  isMember,
  listMembers,
  create,
  update,
  addMember,
  removeMember,
  accessibleProjectIds,
  countMembers,
};
