const { query } = require('../config/db');

function scopeClause(user, params) {
  if (user.role === 'admin') return '';
  params.push(user.id);
  return `EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = e.project_id AND pm.user_id = $${params.length})`;
}

async function list({ user, limit, offset, projectId, status, assignedTo, testCaseId, suiteId, runId, from, to, sortBy = 'created_at', order = 'desc' }) {
  const params = [];
  const conditions = [scopeClause(user, params)].filter(Boolean);
  if (projectId) {
    params.push(projectId);
    conditions.push(`e.project_id = $${params.length}`);
  }
  if (status) {
    params.push(status);
    conditions.push(`e.status = $${params.length}`);
  }
  if (assignedTo) {
    params.push(assignedTo);
    conditions.push(`e.assigned_to = $${params.length}`);
  }
  if (testCaseId) {
    params.push(testCaseId);
    conditions.push(`e.test_case_id = $${params.length}`);
  }
  if (suiteId) {
    params.push(suiteId);
    conditions.push(`e.suite_id = $${params.length}`);
  }
  if (runId) {
    params.push(runId);
    conditions.push(`e.run_id = $${params.length}`);
  }
  if (from) {
    params.push(from);
    conditions.push(`COALESCE(e.executed_at, e.created_at) >= $${params.length}`);
  }
  if (to) {
    params.push(to);
    conditions.push(`COALESCE(e.executed_at, e.created_at) <= $${params.length}`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const sortColumn = ['created_at', 'executed_at', 'status'].includes(sortBy) ? sortBy : 'created_at';
  const direction = order === 'asc' ? 'ASC' : 'DESC';
  const nulls = sortColumn === 'executed_at' ? 'NULLS LAST' : '';
  const queryParams = [...params, limit, offset];

  const result = await query(
    `SELECT e.*, tc.title AS test_case_title, tc.priority AS test_case_priority, tc.type AS test_case_type,
            sa.name AS assigned_to_name, se.name AS executed_by_name, s.name AS suite_name,
            (SELECT COUNT(*) FROM execution_comments c WHERE c.execution_id = e.id) AS comment_count,
            (SELECT COUNT(*) FROM execution_attachments a WHERE a.execution_id = e.id) AS attachment_count
     FROM test_executions e
     JOIN test_cases tc ON tc.id = e.test_case_id
     LEFT JOIN users sa ON sa.id = e.assigned_to
     LEFT JOIN users se ON se.id = e.executed_by
     LEFT JOIN test_suites s ON s.id = e.suite_id
     ${where}
     ORDER BY e.${sortColumn} ${direction} ${nulls}, e.id DESC
     LIMIT $${queryParams.length - 1} OFFSET $${queryParams.length}`,
    queryParams
  );
  const countResult = await query(
    `SELECT COUNT(*) AS total FROM test_executions e ${where}`,
    params
  );
  return { rows: result.rows, total: countResult.rows[0].total };
}

async function findById(id) {
  const result = await query(
    `SELECT e.*, tc.title AS test_case_title, tc.description AS test_case_description,
            tc.priority AS test_case_priority, tc.type AS test_case_type,
            tc.preconditions, tc.postconditions,
            sa.name AS assigned_to_name, se.name AS executed_by_name, s.name AS suite_name
     FROM test_executions e
     JOIN test_cases tc ON tc.id = e.test_case_id
     LEFT JOIN users sa ON sa.id = e.assigned_to
     LEFT JOIN users se ON se.id = e.executed_by
     LEFT JOIN test_suites s ON s.id = e.suite_id
     WHERE e.id = $1`,
    [id]
  );
  return result.rows[0] || null;
}

async function listHistory(executionId, { limit, offset }) {
  const result = await query(
    `SELECT h.*, u.name AS changed_by_name
     FROM execution_history h
     LEFT JOIN users u ON u.id = h.changed_by
     WHERE h.execution_id = $1
     ORDER BY h.changed_at DESC, h.id DESC
     LIMIT $2 OFFSET $3`,
    [executionId, limit, offset]
  );
  const countResult = await query('SELECT COUNT(*) AS total FROM execution_history WHERE execution_id = $1', [
    executionId,
  ]);
  return { rows: result.rows, total: countResult.rows[0].total };
}

async function createMany(client, rows) {
  const created = [];
  for (const row of rows) {
    const result = await client.query(
      `INSERT INTO test_executions
         (test_case_id, project_id, suite_id, run_id, assigned_to, status)
       VALUES ($1, $2, $3, $4, $5, 'pending') RETURNING *`,
      [row.testCaseId, row.projectId, row.suiteId || null, row.runId, row.assignedTo || null]
    );
    created.push(result.rows[0]);
    await client.query(
      `INSERT INTO execution_history (execution_id, changed_by, old_status, new_status, note)
       VALUES ($1, $2, NULL, 'pending', $3)`,
      [result.rows[0].id, row.changedBy || null, row.note || 'Execution created']
    );
  }
  return created;
}

async function lockForUpdate(client, id) {
  const result = await client.query('SELECT * FROM test_executions WHERE id = $1 FOR UPDATE', [id]);
  return result.rows[0] || null;
}

async function updateResult(client, id, { status, comment, executedBy }) {
  const result = await client.query(
    `UPDATE test_executions
     SET status = $2, comment = $3, executed_by = $4, executed_at = NOW(), updated_at = NOW()
     WHERE id = $1 RETURNING *`,
    [id, status, comment || '', executedBy]
  );
  return result.rows[0];
}

async function insertHistory(client, { executionId, changedBy, oldStatus, newStatus, note, changedAt }) {
  const result = await client.query(
    `INSERT INTO execution_history (execution_id, changed_by, old_status, new_status, note, changed_at)
     VALUES ($1, $2, $3, $4, $5, COALESCE($6, NOW())) RETURNING *`,
    [executionId, changedBy, oldStatus, newStatus, note || '', changedAt || null]
  );
  return result.rows[0];
}

async function listAttachments(executionId) {
  const result = await query(
    `SELECT a.id, a.execution_id, a.original_name, a.mime_type, a.size, a.created_at, u.name AS uploaded_by_name
     FROM execution_attachments a LEFT JOIN users u ON u.id = a.uploaded_by
     WHERE a.execution_id = $1 ORDER BY a.created_at DESC`,
    [executionId]
  );
  return result.rows;
}

async function insertAttachment(client, data) {
  const result = await client.query(
    `INSERT INTO execution_attachments
       (execution_id, original_name, stored_name, mime_type, size, uploaded_by)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [data.executionId, data.originalName, data.storedName, data.mimeType, data.size, data.uploadedBy]
  );
  return result.rows[0];
}

async function findAttachment(id) {
  const result = await query('SELECT * FROM execution_attachments WHERE id = $1', [id]);
  return result.rows[0] || null;
}

async function listComments(executionId) {
  const result = await query(
    `SELECT c.*, u.name AS user_name, u.role AS user_role
     FROM execution_comments c LEFT JOIN users u ON u.id = c.user_id
     WHERE c.execution_id = $1 ORDER BY c.created_at ASC`,
    [executionId]
  );
  return result.rows;
}

async function insertComment(client, { executionId, userId, body }) {
  const result = await client.query(
    `INSERT INTO execution_comments (execution_id, user_id, body)
     VALUES ($1, $2, $3) RETURNING *`,
    [executionId, userId, body]
  );
  const userResult = await (client || { query }).query('SELECT name FROM users WHERE id = $1', [userId]);
  return { ...result.rows[0], user_name: userResult.rows[0] ? userResult.rows[0].name : null };
}

async function progress({ user, projectId, runId, suiteId }) {
  const params = [];
  const conditions = [scopeClause(user, params)].filter(Boolean);
  if (projectId) {
    params.push(projectId);
    conditions.push(`e.project_id = $${params.length}`);
  }
  if (runId) {
    params.push(runId);
    conditions.push(`e.run_id = $${params.length}`);
  }
  if (suiteId) {
    params.push(suiteId);
    conditions.push(`e.suite_id = $${params.length}`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const result = await query(
    `SELECT COUNT(*) AS total,
            COUNT(*) FILTER (WHERE e.status <> 'pending') AS completed,
            COUNT(*) FILTER (WHERE e.status = 'pending') AS pending,
            COUNT(*) FILTER (WHERE e.status = 'pass') AS passed,
            COUNT(*) FILTER (WHERE e.status = 'fail') AS failed,
            COUNT(*) FILTER (WHERE e.status = 'blocked') AS blocked,
            COUNT(*) FILTER (WHERE e.status = 'skipped') AS skipped
     FROM test_executions e ${where}`,
    params
  );
  const row = result.rows[0];
  row.completion = row.total > 0 ? Number(((row.completed / row.total) * 100).toFixed(1)) : 0;
  return row;
}

async function countForAnalytics(projectId) {
  const result = await query('SELECT COUNT(*) AS total FROM test_executions WHERE project_id = $1', [projectId]);
  return result.rows[0].total;
}

module.exports = {
  list,
  findById,
  listHistory,
  createMany,
  lockForUpdate,
  updateResult,
  insertHistory,
  listAttachments,
  insertAttachment,
  findAttachment,
  listComments,
  insertComment,
  progress,
  countForAnalytics,
};
