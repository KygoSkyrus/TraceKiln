const { query } = require('../config/db');

function scope(projectIds, column = 'project_id') {
  return `($1::bigint[] IS NULL OR ${column} = ANY($1::bigint[]))`;
}

async function summary(projectIds) {
  const executionStats = query(
    `SELECT
       COUNT(*)::int AS total_executions,
       COUNT(*) FILTER (WHERE status = 'pass')::int AS passed,
       COUNT(*) FILTER (WHERE status = 'fail')::int AS failed,
       COUNT(*) FILTER (WHERE status = 'blocked')::int AS blocked,
       COUNT(*) FILTER (WHERE status = 'skipped')::int AS skipped,
       COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
       COUNT(*) FILTER (WHERE status <> 'pending')::int AS executed
     FROM test_executions WHERE ${scope(projectIds)}`,
    [projectIds]
  );

  const caseStats = query(
    `SELECT COUNT(*)::int AS total_test_cases,
            COUNT(*) FILTER (WHERE EXISTS (
              SELECT 1 FROM test_executions e
              WHERE e.test_case_id = tc.id AND e.status <> 'pending'
            ))::int AS covered_test_cases
     FROM test_cases tc WHERE ${scope(projectIds, 'tc.project_id')}`,
    [projectIds]
  );

  const suiteStats = query(
    `SELECT COUNT(*)::int AS total_suites FROM test_suites WHERE ${scope(projectIds)}`,
    [projectIds]
  );

  const defectStats = query(
    `SELECT COUNT(*)::int AS total_defects,
            COUNT(*) FILTER (WHERE status IN ('open', 'in_progress', 'reopened'))::int AS open_defects
     FROM defects WHERE ${scope(projectIds)}`,
    [projectIds]
  );

  const [executions, cases, suites, defects] = await Promise.all([
    executionStats,
    caseStats,
    suiteStats,
    defectStats,
  ]);
  const stats = executions.rows[0];
  stats.pass_rate =
    stats.executed > 0 ? Number(((stats.passed / stats.executed) * 100).toFixed(1)) : 0;
  stats.coverage =
    cases.rows[0].total_test_cases > 0
      ? Number(((cases.rows[0].covered_test_cases / cases.rows[0].total_test_cases) * 100).toFixed(1))
      : 0;
  return {
    ...stats,
    ...cases.rows[0],
    ...suites.rows[0],
    ...defects.rows[0],
  };
}

async function trends(projectIds, days = 30) {
  const result = await query(
    `WITH day_series AS (
       SELECT generate_series(CURRENT_DATE - ($2::int - 1), CURRENT_DATE, '1 day')::date AS day
     )
     SELECT to_char(d.day, 'YYYY-MM-DD') AS date,
            COUNT(e.id) FILTER (WHERE e.status = 'pass')::int AS passed,
            COUNT(e.id) FILTER (WHERE e.status = 'fail')::int AS failed,
            COUNT(e.id) FILTER (WHERE e.status = 'blocked')::int AS blocked,
            COUNT(e.id) FILTER (WHERE e.status = 'skipped')::int AS skipped,
            COUNT(e.id)::int AS total
     FROM day_series d
     LEFT JOIN test_executions e
       ON e.executed_at >= d.day
      AND e.executed_at < d.day + INTERVAL '1 day'
      AND ${scope(projectIds, 'e.project_id')}
     GROUP BY d.day
     ORDER BY d.day`,
    [projectIds, days]
  );
  return result.rows;
}

async function byPriority(projectIds) {
  const result = await query(
    `SELECT p.priority::text AS priority,
            COALESCE(c.case_count, 0)::int AS case_count,
            COALESCE(x.total, 0)::int AS total,
            COALESCE(x.passed, 0)::int AS passed,
            COALESCE(x.failed, 0)::int AS failed,
            COALESCE(x.blocked, 0)::int AS blocked,
            COALESCE(x.skipped, 0)::int AS skipped,
            COALESCE(x.pending, 0)::int AS pending
     FROM (SELECT unnest(enum_range(NULL::priority))::text AS priority) p
     LEFT JOIN (
       SELECT priority::text AS priority, COUNT(*)::int AS case_count
       FROM test_cases tc WHERE ${scope(projectIds, 'tc.project_id')} GROUP BY priority
     ) c ON c.priority = p.priority
     LEFT JOIN (
       SELECT tc.priority::text AS priority,
              COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE e.status = 'pass')::int AS passed,
              COUNT(*) FILTER (WHERE e.status = 'fail')::int AS failed,
              COUNT(*) FILTER (WHERE e.status = 'blocked')::int AS blocked,
              COUNT(*) FILTER (WHERE e.status = 'skipped')::int AS skipped,
              COUNT(*) FILTER (WHERE e.status = 'pending')::int AS pending
       FROM test_executions e JOIN test_cases tc ON tc.id = e.test_case_id
       WHERE ${scope(projectIds, 'e.project_id')}
       GROUP BY tc.priority
     ) x ON x.priority = p.priority
     ORDER BY CASE p.priority WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END`,
    [projectIds]
  );
  return result.rows.map((row) => ({
    ...row,
    executed: row.passed + row.failed + row.blocked + row.skipped,
    passRate: row.passed + row.failed > 0 ? Number(((row.passed / (row.passed + row.failed)) * 100).toFixed(1)) : 0,
  }));
}

async function byType(projectIds) {
  const result = await query(
    `SELECT t.type::text AS type,
            COALESCE(c.case_count, 0)::int AS case_count,
            COALESCE(x.total, 0)::int AS total,
            COALESCE(x.passed, 0)::int AS passed,
            COALESCE(x.failed, 0)::int AS failed,
            COALESCE(x.blocked, 0)::int AS blocked,
            COALESCE(x.skipped, 0)::int AS skipped,
            COALESCE(x.pending, 0)::int AS pending
     FROM (SELECT unnest(enum_range(NULL::test_type))::text AS type) t
     LEFT JOIN (
       SELECT type::text AS type, COUNT(*)::int AS case_count
       FROM test_cases tc WHERE ${scope(projectIds, 'tc.project_id')} GROUP BY type
     ) c ON c.type = t.type
     LEFT JOIN (
       SELECT tc.type::text AS type,
              COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE e.status = 'pass')::int AS passed,
              COUNT(*) FILTER (WHERE e.status = 'fail')::int AS failed,
              COUNT(*) FILTER (WHERE e.status = 'blocked')::int AS blocked,
              COUNT(*) FILTER (WHERE e.status = 'skipped')::int AS skipped,
              COUNT(*) FILTER (WHERE e.status = 'pending')::int AS pending
       FROM test_executions e JOIN test_cases tc ON tc.id = e.test_case_id
       WHERE ${scope(projectIds, 'e.project_id')}
       GROUP BY tc.type
     ) x ON x.type = t.type
     ORDER BY t.type`,
    [projectIds]
  );
  return result.rows.map((row) => ({
    ...row,
    executed: row.passed + row.failed + row.blocked + row.skipped,
    passRate: row.passed + row.failed > 0 ? Number(((row.passed / (row.passed + row.failed)) * 100).toFixed(1)) : 0,
  }));
}

async function byTester(projectIds) {
  const result = await query(
    `SELECT u.id, u.name, u.role,
            COUNT(e.id)::int AS assigned,
            COUNT(e.id) FILTER (WHERE e.status <> 'pending')::int AS completed,
            COUNT(e.id) FILTER (WHERE e.status = 'pass')::int AS passed,
            COUNT(e.id) FILTER (WHERE e.status = 'fail')::int AS failed,
            COUNT(e.id) FILTER (WHERE e.status = 'pending')::int AS pending
     FROM test_executions e JOIN users u ON u.id = e.assigned_to
     WHERE ${scope(projectIds, 'e.project_id')}
     GROUP BY u.id, u.name, u.role
     ORDER BY assigned DESC, u.name`,
    [projectIds]
  );
  return result.rows.map((row) => ({
    ...row,
    passRate: row.completed > 0 ? Number(((row.passed / row.completed) * 100).toFixed(1)) : 0,
    progress: row.assigned > 0 ? Number(((row.completed / row.assigned) * 100).toFixed(1)) : 0,
  }));
}

async function defects(projectIds) {
  const [totals, severity, status, density] = await Promise.all([
    query(
      `SELECT COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE status IN ('open', 'in_progress', 'reopened'))::int AS open
       FROM defects WHERE ${scope(projectIds)}`,
      [projectIds]
    ),
    query(
      `SELECT s.severity::text AS severity, COUNT(d.id)::int AS count
       FROM (SELECT unnest(enum_range(NULL::defect_severity)) AS severity) s
       LEFT JOIN defects d ON d.severity = s.severity AND ${scope(projectIds, 'd.project_id')}
       GROUP BY s.severity
       ORDER BY CASE s.severity WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END`,
      [projectIds]
    ),
    query(
      `SELECT s.status::text AS status, COUNT(d.id)::int AS count
       FROM (SELECT unnest(enum_range(NULL::defect_status)) AS status) s
       LEFT JOIN defects d ON d.status = s.status AND ${scope(projectIds, 'd.project_id')}
       GROUP BY s.status
       ORDER BY s.status`,
      [projectIds]
    ),
    query(
      `SELECT
         (SELECT COUNT(*)::int FROM defects d WHERE ${scope(projectIds, 'd.project_id')}) AS defects,
         (SELECT COUNT(*)::int FROM test_cases tc WHERE ${scope(projectIds, 'tc.project_id')}) AS test_cases,
         (SELECT COUNT(*)::int FROM test_executions e WHERE ${scope(projectIds, 'e.project_id')}) AS executions`,
      [projectIds]
    ),
  ]);

  const counts = density.rows[0];
  return {
    total: totals.rows[0].total,
    open: totals.rows[0].open,
    bySeverity: severity.rows,
    byStatus: status.rows,
    density: {
      perTestCase: counts.test_cases > 0 ? Number((counts.defects / counts.test_cases).toFixed(2)) : 0,
      per100Executions: counts.executions > 0 ? Number(((counts.defects / counts.executions) * 100).toFixed(2)) : 0,
      testCases: counts.test_cases,
      executions: counts.executions,
    },
  };
}

module.exports = { summary, trends, byPriority, byType, byTester, defects };
