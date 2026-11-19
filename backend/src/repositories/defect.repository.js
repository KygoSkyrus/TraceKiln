const { query } = require('../config/db');

function scopeClause(user, params) {
  if (user.role === 'admin') return '';
  params.push(user.id);
  return `EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = d.project_id AND pm.user_id = $${params.length})`;
}

async function list({ user, limit, offset, projectId, severity, status, testCaseId, q, sortBy = 'created_at', order = 'desc' }) {
  const params = [];
  const conditions = [scopeClause(user, params)].filter(Boolean);
  if (projectId) {
    params.push(projectId);
    conditions.push(`d.project_id = $${params.length}`);
  }
  if (severity) {
    params.push(severity);
    conditions.push(`d.severity = $${params.length}`);
  }
  if (status) {
    params.push(status);
    conditions.push(`d.status = $${params.length}`);
  }
  if (testCaseId) {
    params.push(testCaseId);
    conditions.push(`d.test_case_id = $${params.length}`);
  }
  if (q) {
    params.push(`%${q}%`);
    conditions.push(`(d.title ILIKE $${params.length} OR d.description ILIKE $${params.length})`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const sortColumn = ['created_at', 'severity', 'status'].includes(sortBy) ? sortBy : 'created_at';
  const direction = order === 'asc' ? 'ASC' : 'DESC';
  const queryParams = [...params, limit, offset];

  const result = await query(
    `SELECT d.*, tc.title AS test_case_title, p.name AS project_name, u.name AS reported_by_name
     FROM defects d
     JOIN projects p ON p.id = d.project_id
     LEFT JOIN test_cases tc ON tc.id = d.test_case_id
     LEFT JOIN users u ON u.id = d.reported_by
     ${where}
     ORDER BY d.${sortColumn} ${direction}, d.id DESC
     LIMIT $${queryParams.length - 1} OFFSET $${queryParams.length}`,
    queryParams
  );
  const countResult = await query(`SELECT COUNT(*) AS total FROM defects d ${where}`, params);
  return { rows: result.rows, total: countResult.rows[0].total };
}

async function findById(id) {
  const result = await query(
    `SELECT d.*, tc.title AS test_case_title, p.name AS project_name, u.name AS reported_by_name
     FROM defects d
     JOIN projects p ON p.id = d.project_id
     LEFT JOIN test_cases tc ON tc.id = d.test_case_id
     LEFT JOIN users u ON u.id = d.reported_by
     WHERE d.id = $1`,
    [id]
  );
  return result.rows[0] || null;
}

async function create(client, data) {
  const executor = client || { query };
  const result = await executor.query(
    `INSERT INTO defects
       (project_id, execution_id, test_case_id, title, description, severity, status, reported_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [
      data.projectId,
      data.executionId || null,
      data.testCaseId || null,
      data.title,
      data.description,
      data.severity,
      data.status,
      data.reportedBy,
    ]
  );
  return result.rows[0];
}

async function update(id, data) {
  const fields = [];
  const params = [];
  for (const key of ['title', 'description', 'severity', 'status']) {
    if (data[key] === undefined) continue;
    params.push(data[key]);
    fields.push(`${key} = $${params.length}`);
  }
  if (!fields.length) return findById(id);
  params.push(id);
  const result = await query(
    `UPDATE defects SET ${fields.join(', ')}, updated_at = NOW() WHERE id = $${params.length} RETURNING *`,
    params
  );
  return result.rows[0] || null;
}

async function projectIdForExecution(executionId) {
  const result = await query('SELECT project_id, test_case_id, status FROM test_executions WHERE id = $1', [
    executionId,
  ]);
  return result.rows[0] || null;
}

module.exports = { list, findById, create, update, projectIdForExecution };
