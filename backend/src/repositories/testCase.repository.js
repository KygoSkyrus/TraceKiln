const { query } = require('../config/db');

const SORT_COLUMNS = {
  created_at: 'tc.created_at',
  updated_at: 'tc.updated_at',
  title: 'tc.title',
  type: 'tc.type',
  priority:
    "CASE tc.priority WHEN 'critical' THEN 4 WHEN 'high' THEN 3 WHEN 'medium' THEN 2 ELSE 1 END",
};

function buildFilters({ user, projectId, priority, type, tags, suiteId, q }, params = []) {
  const conditions = [];

  if (user && user.role !== 'admin') {
    params.push(user.id);
    conditions.push(
      `EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = tc.project_id AND pm.user_id = $${params.length})`
    );
  }
  if (projectId) {
    params.push(projectId);
    conditions.push(`tc.project_id = $${params.length}`);
  }
  if (priority) {
    params.push(priority);
    conditions.push(`tc.priority = $${params.length}`);
  }
  if (type) {
    params.push(type);
    conditions.push(`tc.type = $${params.length}`);
  }
  if (tags && tags.length) {
    params.push(tags);
    conditions.push(`tc.tags && $${params.length}::text[]`);
  }
  if (suiteId) {
    params.push(suiteId);
    conditions.push(
      `EXISTS (SELECT 1 FROM test_suite_cases tsc WHERE tsc.test_case_id = tc.id AND tsc.suite_id = $${params.length})`
    );
  }
  if (q) {
    params.push(q);
    const searchParam = `$${params.length}`;
    params.push(`%${q}%`);
    conditions.push(
      `(to_tsvector('english', tc.title || ' ' || tc.description) @@ plainto_tsquery('english', ${searchParam}) OR tc.title ILIKE $${params.length})`
    );
  }

  return { where: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '', params };
}

async function list({ user, limit, offset, sortBy = 'created_at', order = 'desc', ...filters }) {
  const { where, params } = buildFilters({ user, ...filters });
  const sortColumn = SORT_COLUMNS[sortBy] || SORT_COLUMNS.created_at;
  const direction = order === 'asc' ? 'ASC' : 'DESC';
  const queryParams = [...params, limit, offset];

  const result = await query(
    `SELECT tc.*, u.name AS created_by_name, p.name AS project_name,
            (SELECT COUNT(*) FROM test_steps ts WHERE ts.test_case_id = tc.id) AS step_count,
            (SELECT e.status FROM test_executions e WHERE e.test_case_id = tc.id
             ORDER BY e.created_at DESC LIMIT 1) AS last_status
     FROM test_cases tc
     JOIN users u ON u.id = tc.created_by
     JOIN projects p ON p.id = tc.project_id
     ${where}
     ORDER BY ${sortColumn} ${direction}, tc.id DESC
     LIMIT $${queryParams.length - 1} OFFSET $${queryParams.length}`,
    queryParams
  );
  const countResult = await query(`SELECT COUNT(*) AS total FROM test_cases tc ${where}`, params);
  return { rows: result.rows, total: countResult.rows[0].total };
}

async function findById(id) {
  const result = await query(
    `SELECT tc.*, u.name AS created_by_name, p.name AS project_name,
            (SELECT COUNT(*) FROM test_executions e WHERE e.test_case_id = tc.id) AS execution_count,
            (SELECT e.status FROM test_executions e WHERE e.test_case_id = tc.id
             ORDER BY e.created_at DESC LIMIT 1) AS last_status
     FROM test_cases tc
     JOIN users u ON u.id = tc.created_by
     JOIN projects p ON p.id = tc.project_id
     WHERE tc.id = $1`,
    [id]
  );
  const testCase = result.rows[0];
  if (!testCase) return null;
  const steps = await query(
    'SELECT id, step_number, action, expected_result FROM test_steps WHERE test_case_id = $1 ORDER BY step_number',
    [id]
  );
  return { ...testCase, steps: steps.rows };
}

async function create(client, data) {
  const executor = client || { query };
  const result = await executor.query(
    `INSERT INTO test_cases
       (project_id, title, description, priority, type, preconditions, postconditions, tags, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
    [
      data.projectId,
      data.title,
      data.description,
      data.priority,
      data.type,
      data.preconditions,
      data.postconditions,
      data.tags,
      data.createdBy,
    ]
  );
  return result.rows[0];
}

async function update(id, data) {
  const fieldMap = {
    title: 'title',
    description: 'description',
    priority: 'priority',
    type: 'type',
    preconditions: 'preconditions',
    postconditions: 'postconditions',
    tags: 'tags',
  };
  const fields = [];
  const params = [];
  for (const [key, column] of Object.entries(fieldMap)) {
    if (data[key] === undefined) continue;
    params.push(data[key]);
    fields.push(`${column} = $${params.length}`);
  }
  if (!fields.length) return findById(id);
  params.push(id);
  const result = await query(
    `UPDATE test_cases SET ${fields.join(', ')}, updated_at = NOW()
     WHERE id = $${params.length} RETURNING *`,
    params
  );
  return result.rows[0] || null;
}

async function replaceSteps(client, testCaseId, steps) {
  await client.query('DELETE FROM test_steps WHERE test_case_id = $1', [testCaseId]);
  for (let i = 0; i < steps.length; i += 1) {
    await client.query(
      `INSERT INTO test_steps (test_case_id, step_number, action, expected_result)
       VALUES ($1, $2, $3, $4)`,
      [testCaseId, i + 1, steps[i].action, steps[i].expectedResult]
    );
  }
}

async function insertSteps(client, testCaseId, steps) {
  for (let i = 0; i < steps.length; i += 1) {
    await client.query(
      `INSERT INTO test_steps (test_case_id, step_number, action, expected_result)
       VALUES ($1, $2, $3, $4)`,
      [testCaseId, i + 1, steps[i].action, steps[i].expectedResult]
    );
  }
}

async function findByIds(ids) {
  if (!ids.length) return [];
  const result = await query(
    'SELECT id, project_id, title, priority FROM test_cases WHERE id = ANY($1::bigint[])',
    [ids]
  );
  return result.rows;
}

async function projectIdFor(id) {
  const result = await query('SELECT project_id FROM test_cases WHERE id = $1', [id]);
  return result.rows[0] ? result.rows[0].project_id : null;
}

async function remove(ids) {
  if (!ids.length) return [];
  const result = await query(
    'DELETE FROM test_cases WHERE id = ANY($1::bigint[]) RETURNING id, project_id',
    [ids]
  );
  return result.rows;
}

async function updatePriorityBulk(ids, priority) {
  if (!ids.length) return [];
  const result = await query(
    `UPDATE test_cases SET priority = $2, updated_at = NOW()
     WHERE id = ANY($1::bigint[]) RETURNING id, project_id`,
    [ids, priority]
  );
  return result.rows;
}

async function exportRows({ user, ...filters }) {
  const { where, params } = buildFilters({ user, ...filters });
  const result = await query(
    `SELECT tc.id, tc.title, tc.description, tc.priority, tc.type, tc.preconditions,
            tc.postconditions, tc.tags, tc.created_at, p.name AS project_name,
            (SELECT COUNT(*) FROM test_steps ts WHERE ts.test_case_id = tc.id) AS step_count,
            (SELECT e.status FROM test_executions e WHERE e.test_case_id = tc.id
             ORDER BY e.created_at DESC LIMIT 1) AS last_status
     FROM test_cases tc JOIN projects p ON p.id = tc.project_id
     ${where}
     ORDER BY tc.created_at DESC`,
    params
  );
  return result.rows;
}

async function countByProject(projectId) {
  const result = await query('SELECT COUNT(*) AS total FROM test_cases WHERE project_id = $1', [projectId]);
  return result.rows[0].total;
}

module.exports = {
  list,
  findById,
  create,
  update,
  replaceSteps,
  insertSteps,
  findByIds,
  projectIdFor,
  remove,
  updatePriorityBulk,
  exportRows,
  countByProject,
  buildFilters,
  SORT_COLUMNS,
};
