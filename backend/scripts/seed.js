const bcrypt = require('bcryptjs');
const { pool, withTransaction } = require('../src/config/db');
const env = require('../src/config/env');

const DEMO_PROJECT = 'Commerce Platform';

const USERS = [
  { name: env.ADMIN_NAME, email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD, role: 'admin' },
  { name: 'Leah Lead', email: 'lead@example.com', password: 'Lead@12345', role: 'test-lead' },
  { name: 'Tara Tester', email: 'tester1@example.com', password: 'Tester@12345', role: 'tester' },
  { name: 'Tom Tester', email: 'tester2@example.com', password: 'Tester@12345', role: 'tester' },
  { name: 'Rita Readonly', email: 'readonly@example.com', password: 'Readonly@12345', role: 'read-only' },
];

const CASE_BLUEPRINTS = [
  ['User can sign in with valid credentials', 'Authentication', 'critical', 'smoke', ['auth', 'login']],
  ['Invalid password shows a generic error', 'Authentication', 'high', 'functional', ['auth', 'security']],
  ['Account locks after five failed attempts', 'Authentication', 'high', 'regression', ['auth', 'security']],
  ['Password reset email is delivered', 'Authentication', 'medium', 'integration', ['auth', 'email']],
  ['Product search returns relevant results', 'Catalog', 'high', 'functional', ['catalog', 'search']],
  ['Search handles special characters safely', 'Catalog', 'high', 'regression', ['catalog', 'security']],
  ['Product detail page shows price and stock', 'Catalog', 'medium', 'ui', ['catalog', 'ui']],
  ['Category filter combines with search', 'Catalog', 'medium', 'functional', ['catalog', 'filter']],
  ['Add item to cart updates the badge', 'Cart', 'high', 'smoke', ['cart']],
  ['Cart persists across page reloads', 'Cart', 'medium', 'integration', ['cart', 'session']],
  ['Quantity cannot exceed available stock', 'Cart', 'high', 'functional', ['cart', 'inventory']],
  ['Remove item from cart recalculates total', 'Cart', 'medium', 'functional', ['cart']],
  ['Checkout validates shipping address', 'Checkout', 'high', 'functional', ['checkout', 'validation']],
  ['Payment failure keeps the cart intact', 'Checkout', 'critical', 'regression', ['checkout', 'payments']],
  ['Order confirmation email is sent', 'Checkout', 'medium', 'integration', ['checkout', 'email']],
  ['Order history lists previous orders', 'Orders', 'medium', 'functional', ['orders']],
  ['Order status updates after fulfilment', 'Orders', 'low', 'integration', ['orders', 'api']],
  ['API rejects requests without a token', 'Platform', 'critical', 'api', ['api', 'security']],
  ['API returns 429 when rate limited', 'Platform', 'high', 'api', ['api', 'performance']],
  ['Dashboard loads within two seconds', 'Platform', 'low', 'regression', ['performance', 'ui']],
  ['Keyboard navigation works on the cart', 'Cart', 'low', 'ui', ['accessibility', 'ui']],
  ['Refund request creates a support ticket', 'Orders', 'medium', 'integration', ['orders', 'support']],
];

const SEVERITIES = ['high', 'medium', 'critical', 'low'];

function daysAgo(days, hour = 10) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, 0, 0, 0);
  return date;
}

async function ensureUser(client, user) {
  const existing = await client.query('SELECT id, role FROM users WHERE LOWER(email) = LOWER($1)', [user.email]);
  if (existing.rows.length > 0) return existing.rows[0].id;
  const hash = await bcrypt.hash(user.password, 10);
  const result = await client.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, $4) RETURNING id`,
    [user.name, user.email, hash, user.role]
  );
  return result.rows[0].id;
}

async function seed() {
  await withTransaction(async (client) => {
    const userIds = {};
    for (const user of USERS) {
      userIds[user.role === 'test-lead' ? 'lead' : user.role === 'admin' ? 'admin' : user.role === 'read-only' ? 'readonly' : user.email] =
        await ensureUser(client, user);
    }
    const adminId = userIds.admin;
    const leadId = userIds.lead;
    const tester1Id = userIds['tester1@example.com'];
    const tester2Id = userIds['tester2@example.com'];
    const readonlyId = userIds.readonly;

    const existingProject = await client.query('SELECT id FROM projects WHERE name = $1', [DEMO_PROJECT]);
    if (existingProject.rows.length > 0) {
      console.log('Users ensured. Demo data already present; skipping project seed.');
      return;
    }

    const project = await client.query(
      `INSERT INTO projects (name, description, version, status, created_by)
       VALUES ($1, $2, $3, 'active', $4) RETURNING id`,
      [
        DEMO_PROJECT,
        'Reference project for the demo: a storefront with authentication, catalog, cart, checkout and orders.',
        '2.3.0',
        adminId,
      ]
    );
    const projectId = project.rows[0].id;

    for (const userId of [adminId, leadId, tester1Id, tester2Id, readonlyId]) {
      await client.query(
        'INSERT INTO project_members (project_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [projectId, userId]
      );
    }

    const caseIds = [];
    for (let i = 0; i < CASE_BLUEPRINTS.length; i += 1) {
      const [title, area, priority, type, tags] = CASE_BLUEPRINTS[i];
      const description = `${area}: verify that ${title.toLowerCase()}. This case covers the expected behaviour and the main regression risk.`;
      const result = await client.query(
        `INSERT INTO test_cases
           (project_id, title, description, priority, type, preconditions, postconditions, tags, created_by, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
        [
          projectId,
          title,
          description,
          priority,
          type,
          `The ${area.toLowerCase()} area is available and the test data set is loaded.`,
          'No residual state is left behind; the account and data are reusable.',
          tags,
          leadId,
          daysAgo(45 - i),
        ]
      );
      const caseId = result.rows[0].id;
      caseIds.push(caseId);

      const stepCount = i % 3 === 0 ? 4 : 3;
      for (let s = 1; s <= stepCount; s += 1) {
        await client.query(
          `INSERT INTO test_steps (test_case_id, step_number, action, expected_result)
           VALUES ($1, $2, $3, $4)`,
          [
            caseId,
            s,
            s === 1
              ? `Open the ${area.toLowerCase()} screen and sign in as a standard user.`
              : s === stepCount
                ? 'Submit the change and inspect the confirmation.'
                : `Perform step ${s} of the scenario with valid data.`,
            s === stepCount
              ? 'The UI shows a success confirmation and the data is persisted.'
              : `Step ${s} completes without an error and the expected state is shown.`,
          ]
        );
      }
    }

    const smokeSuite = await client.query(
      `INSERT INTO test_suites (project_id, name, description, created_by)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [projectId, 'Storefront smoke suite', 'Fast confidence check run before every release.', leadId]
    );
    const regressionSuite = await client.query(
      `INSERT INTO test_suites (project_id, name, description, created_by)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [projectId, 'Checkout regression suite', 'Payment, cart and order regressions.', leadId]
    );

    const smokeCases = caseIds.filter((_, index) => index % 4 === 0).slice(0, 8);
    const regressionCases = caseIds.slice(12, 20);
    for (let i = 0; i < smokeCases.length; i += 1) {
      await client.query(
        'INSERT INTO test_suite_cases (suite_id, test_case_id, position) VALUES ($1,$2,$3)',
        [smokeSuite.rows[0].id, smokeCases[i], i]
      );
    }
    for (let i = 0; i < regressionCases.length; i += 1) {
      await client.query(
        'INSERT INTO test_suite_cases (suite_id, test_case_id, position) VALUES ($1,$2,$3)',
        [regressionSuite.rows[0].id, regressionCases[i], i]
      );
    }

    const statuses = ['pass', 'pass', 'pass', 'fail', 'blocked', 'skipped'];
    let failCount = 0;
    for (let round = 0; round < 4; round += 1) {
      for (let i = 0; i < caseIds.length; i += 1) {
        if ((i + round) % 5 === 0 && round < 2) continue;
        const status = statuses[(i + round * 2) % statuses.length];
        const executedAt = daysAgo(round * 6 + (i % 5), 9 + (i % 8));
        const assignedTo = i % 2 === 0 ? tester1Id : tester2Id;
        const executedBy = status === 'pending' ? null : assignedTo;
        const insertedExecution = await client.query(
          `INSERT INTO test_executions
             (test_case_id, project_id, suite_id, run_id, assigned_to, executed_by, status, comment, executed_at, created_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
          [
            caseIds[i],
            projectId,
            i < 8 && round === 0 ? smokeSuite.rows[0].id : null,
            null,
            assignedTo,
            executedBy,
            status,
            status === 'fail' ? 'Observed behaviour differs from the expected result.' : '',
            status === 'pending' ? null : executedAt,
            executedAt,
          ]
        );
        const executionId = insertedExecution.rows[0].id;
        if (status !== 'pass' && status !== 'skipped') {
          await client.query(
            `INSERT INTO execution_history (execution_id, changed_by, old_status, new_status, note, changed_at)
             VALUES ($1, $2, 'pending', $3, $4, $5)`,
            [
              executionId,
              assignedTo,
              status,
              status === 'fail' ? 'Result recorded as fail.' : 'Result recorded.',
              executedAt,
            ]
          );
          if (status === 'fail' && failCount < 7) {
            await client.query(
              `INSERT INTO defects (project_id, execution_id, test_case_id, title, description, severity, status, reported_by, created_at, updated_at)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$9)`,
              [
                projectId,
                executionId,
                caseIds[i],
                `[${CASE_BLUEPRINTS[i][1]}] ${CASE_BLUEPRINTS[i][0]} fails`,
                'The automated seed observed a mismatch between expected and actual behaviour. Reproduce with the steps from the test case.',
                SEVERITIES[failCount % SEVERITIES.length],
                failCount % 3 === 0 ? 'in_progress' : 'open',
                tester1Id,
                executedAt,
              ]
            );
            failCount += 1;
          }
        }
      }
    }

    // A few pending assignments so "My assignments" is useful out of the box.
    const pendingCases = caseIds.slice(-5);
    const runId = '11111111-1111-4111-8111-111111111111';
    for (let i = 0; i < pendingCases.length; i += 1) {
      await client.query(
        `INSERT INTO test_executions
           (test_case_id, project_id, suite_id, run_id, assigned_to, status)
         VALUES ($1,$2,$3,$4,$5,'pending')`,
        [pendingCases[i], projectId, regressionSuite.rows[0].id, runId, i % 2 === 0 ? tester1Id : tester2Id]
      );
    }

    console.log(`Seeded ${USERS.length} users, project "${DEMO_PROJECT}", ${caseIds.length} test cases.`);
    console.log('Login with:', env.ADMIN_EMAIL, '/', env.ADMIN_PASSWORD);
    console.log('Tester login: tester1@example.com / Tester@12345');
  });
}

async function main() {
  try {
    await seed();
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

main();
