const { query } = require('../config/db');

function scopeClause(user, params) {
  if (user.role === 'admin') return '';
  params.push(user.id);
  return `EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = s.project_id AND pm.user_id = $${params.length})`;
}

async function list({ user, limit, offset, projectId, q, sortBy = 'created_at', order = 'desc' }) {
  const params = [];
  const conditions = [scopeClause(user, params)].filter(Boolean);
  if (projectId) {
    params.push(projectId);
    conditions.push(`s.project_id = $${params.length}`);
  }
  if (q) {
    params.push(`%${q}%`);
    conditions.push(`(s.name ILIKE $${params.length} OR s.description ILIKE $${params.length})`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const sortColumn = ['created_at', 'updated_at', 'name'].includes(sortBy) ? sortBy : 'created_at';
  const direction = order === 'asc' ? 'ASC' : 'DESC';
  const queryParams = [...params, limit, offset];

  const result = await query(
    `SELECT s.*, p.name AS project_name, u.name AS created_by_name,
            (SELECT COUNT(*) FROM test_suite_cases tsc WHERE tsc.suite_id = s.id) AS case_count
     FROM test_suites s
     JOIN projects p ON p.id = s.project_id
     JOIN users u ON u.id = s.created_by
     ${where}
     ORDER BY s.${sortColumn} ${direction}, s.id DESC
     LIMIT $${queryParams.length - 1} OFFSET $${queryParams.length}`,
    queryParams
  );
  const countResult = await query(`SELECT COUNT(*) AS total FROM test_suites s ${where}`, params);
  return { rows: result.rows, total: countResult.rows[0].total };
}

async function findById(id) {
  const result = await query(
    `SELECT s.*, p.name AS project_name, u.name AS created_by_name,
            (SELECT COUNT(*) FROM test_suite_cases tsc WHERE tsc.suite_id = s.id) AS case_count
     FROM test_suites s
     JOIN projects p ON p.id = s.project_id
     JOIN users u ON u.id = s.created_by
     WHERE s.id = $1`,
    [id]
  );
  return result.rows[0] || null;
}

async function listCases(suiteId) {
  const result = await query(
    `SELECT tc.id, tc.title, tc.priority, tc.type, tc.tags, tc.description,
            tsc.position,
            (SELECT COUNT(*) FROM test_steps ts WHERE ts.test_case_id = tc.id) AS step_count,
            (SELECT e.status FROM test_executions e
              WHERE e.test_case_id = tc.id AND e.suite_id = $1
              ORDER BY e.created_at DESC LIMIT 1) AS last_status,
            (SELECT e.executed_at FROM test_executions e
              WHERE e.test_case_id = tc.id AND e.suite_id = $1
              ORDER BY e.created_at DESC LIMIT 1) AS last_executed_at
     FROM test_suite_cases tsc
     JOIN test_cases tc ON tc.id = tsc.test_case_id
     WHERE tsc.suite_id = $1
     ORDER BY tsc.position, tc.id`,
    [suiteId]
  );
  return result.rows;
}

async function create({ projectId, name, description, createdBy }) {
  const result = await query(
    `INSERT INTO test_suites (project_id, name, description, created_by)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [projectId, name, description, createdBy]
  );
  return result.rows[0];
}

async function update(id, data) {
  const fields = [];
  const params = [];
  for (const key of ['name', 'description']) {
    if (data[key] === undefined) continue;
    params.push(data[key]);
    fields.push(`${key} = $${params.length}`);
  }
  if (!fields.length) return findById(id);
  params.push(id);
  const result = await query(
    `UPDATE test_suites SET ${fields.join(', ')}, updated_at = NOW()
     WHERE id = $${params.length} RETURNING *`,
    params
  );
  return result.rows[0] || null;
}

async function remove(id) {
  const result = await query('DELETE FROM test_suites WHERE id = $1 RETURNING id, project_id', [id]);
  return result.rows[0] || null;
}

async function addCases(suiteId, testCaseIds) {
  const result = await query(
    `WITH next_position AS (
       SELECT COALESCE(MAX(position), -1) + 1 AS start FROM test_suite_cases WHERE suite_id = $1
     )
     INSERT INTO test_suite_cases (suite_id, test_case_id, position)
     SELECT $1, cid, next_position.start + ordinality - 1
     FROM unnest($2::bigint[]) WITH ORDINALITY AS t(cid, ordinality), next_position
     ON CONFLICT (suite_id, test_case_id) DO NOTHING
     RETURNING test_case_id, position`,
    [suiteId, testCaseIds]
  );
  return result.rows;
}

async function removeCase(suiteId, testCaseId) {
  const result = await query(
    'DELETE FROM test_suite_cases WHERE suite_id = $1 AND test_case_id = $2 RETURNING test_case_id',
    [suiteId, testCaseId]
  );
  return result.rowCount > 0;
}

async function caseIds(suiteId) {
  const result = await query(
    'SELECT tsc.test_case_id, tc.project_id, tc.title FROM test_suite_cases tsc JOIN test_cases tc ON tc.id = tsc.test_case_id WHERE tsc.suite_id = $1',
    [suiteId]
  );
  return result.rows;
}

async function latestResultPerCase(suiteId) {
  // Start from the suite membership so cases that were never run appear with a
  // null status instead of being silently omitted from reports.
  const result = await query(
    `SELECT tsc.test_case_id, tc.title, latest.status, latest.executed_at
     FROM test_suite_cases tsc
     JOIN test_cases tc ON tc.id = tsc.test_case_id
     LEFT JOIN LATERAL (
       SELECT e.status, e.executed_at
       FROM test_executions e
       WHERE e.test_case_id = tsc.test_case_id AND e.suite_id = tsc.suite_id
       ORDER BY e.created_at DESC
       LIMIT 1
     ) latest ON TRUE
     WHERE tsc.suite_id = $1
     ORDER BY tsc.position, tc.id`,
    [suiteId]
  );
  return result.rows;
}

async function report(suiteId) {
  const [suite, latest] = await Promise.all([findById(suiteId), latestResultPerCase(suiteId)]);
  const totals = { pass: 0, fail: 0, blocked: 0, skipped: 0, pending: 0, not_run: 0 };
  let lastRun = null;
  for (const row of latest) {
    if (!row.status) totals.not_run += 1;
    else totals[row.status] = (totals[row.status] || 0) + 1;
    if (row.executed_at && (!lastRun || row.executed_at > lastRun)) lastRun = row.executed_at;
  }
  const executed = totals.pass + totals.fail + totals.blocked + totals.skipped;
  const passRate = executed > 0 ? Number(((totals.pass / executed) * 100).toFixed(1)) : 0;
  return {
    suite,
    totals,
    caseCount: suite ? suite.case_count : 0,
    passRate,
    lastRun,
    cases: latest,
  };
}

async function countByProject(projectId) {
  const result = await query('SELECT COUNT(*) AS total FROM test_suites WHERE project_id = $1', [projectId]);
  return result.rows[0].total;
}

module.exports = {
  list,
  findById,
  listCases,
  create,
  update,
  remove,
  addCases,
  removeCase,
  caseIds,
  latestResultPerCase,
  report,
  countByProject,
};
