const bcrypt = require('bcryptjs');
const { query } = require('../../src/config/db');
const { signToken } = require('../../src/config/jwt');

const PASSWORD = 'Test@12345';
// low cost keeps the suite fast, production uses bcrypts default cost
const BCRYPT_ROUNDS = 4;

const TABLES = [
  'execution_comments',
  'execution_attachments',
  'execution_history',
  'defects',
  'test_executions',
  'test_suite_cases',
  'test_suites',
  'test_steps',
  'test_cases',
  'project_members',
  'projects',
  'users',
].join(', ');

async function insertUser({ name, email, role, isActive = true, passwordHash }) {
  const result = await query(
    `INSERT INTO users (name, email, password_hash, role, is_active)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, name, email, role, is_active, created_at`,
    [name, email, passwordHash, role, isActive]
  );
  return result.rows[0];
}

async function insertProject({ name, description, createdBy, status = 'active' }) {
  const result = await query(
    `INSERT INTO projects (name, description, version, status, created_by)
     VALUES ($1, $2, '1.0.0', $3, $4) RETURNING *`,
    [name, description, status, createdBy]
  );
  return result.rows[0];
}

async function addMember(projectId, userId) {
  await query('INSERT INTO project_members (project_id, user_id) VALUES ($1, $2)', [projectId, userId]);
}

async function insertCase({ projectId, title, description = '', priority = 'medium', type = 'functional', tags = [], createdBy, steps = [] }) {
  const result = await query(
    `INSERT INTO test_cases
       (project_id, title, description, priority, type, preconditions, postconditions, tags, created_by)
     VALUES ($1, $2, $3, $4, $5, '', '', $6, $7) RETURNING *`,
    [projectId, title, description, priority, type, tags, createdBy]
  );
  const testCase = result.rows[0];
  for (let index = 0; index < steps.length; index += 1) {
    await query(
      `INSERT INTO test_steps (test_case_id, step_number, action, expected_result)
       VALUES ($1, $2, $3, $4)`,
      [testCase.id, index + 1, steps[index].action, steps[index].expectedResult]
    );
  }
  return testCase;
}

async function insertExecution({
  testCase,
  assignedTo,
  executedBy = null,
  status = 'pending',
  comment = '',
  suiteId = null,
  executedAt = null,
}) {
  const result = await query(
    `INSERT INTO test_executions
       (test_case_id, project_id, suite_id, assigned_to, executed_by, status, comment, executed_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
    [testCase.id, testCase.project_id, suiteId, assignedTo, executedBy, status, comment, executedAt]
  );
  return result.rows[0];
}

/**
 * Resets every table and installs a deterministic data set:
 * two projects, six users covering each role, five test cases, one suite and
 * two completed executions (one pass, one fail) with a linked defect.
 */
async function seedDatabase() {
  await query(`TRUNCATE TABLE ${TABLES} RESTART IDENTITY CASCADE`);
  const passwordHash = await bcrypt.hash(PASSWORD, BCRYPT_ROUNDS);

  const admin = await insertUser({
    name: 'Ada Admin',
    email: 'admin@test.local',
    role: 'admin',
    passwordHash,
  });
  const lead = await insertUser({
    name: 'Leah Lead',
    email: 'lead@test.local',
    role: 'test-lead',
    passwordHash,
  });
  const tester1 = await insertUser({
    name: 'Tara Tester',
    email: 'tester1@test.local',
    role: 'tester',
    passwordHash,
  });
  const tester2 = await insertUser({
    name: 'Tom Tester',
    email: 'tester2@test.local',
    role: 'tester',
    passwordHash,
  });
  const tester3 = await insertUser({
    name: 'Tina Tester',
    email: 'tester3@test.local',
    role: 'tester',
    passwordHash,
  });
  const outsider = await insertUser({
    name: 'Oscar Outsider',
    email: 'outsider@test.local',
    role: 'tester',
    passwordHash,
  });
  const readonly = await insertUser({
    name: 'Rita Readonly',
    email: 'readonly@test.local',
    role: 'read-only',
    passwordHash,
  });
  const inactive = await insertUser({
    name: 'Ivan Inactive',
    email: 'inactive@test.local',
    role: 'tester',
    isActive: false,
    passwordHash,
  });

  const alpha = await insertProject({
    name: 'Atlas Checkout',
    description: 'Checkout and payment flows.',
    createdBy: lead.id,
  });
  const beta = await insertProject({
    name: 'Orbit Admin',
    description: 'Back-office administration.',
    createdBy: admin.id,
  });

  for (const member of [lead, tester1, tester3, readonly]) await addMember(alpha.id, member.id);
  await addMember(beta.id, tester2.id);

  const loginCase = await insertCase({
    projectId: alpha.id,
    title: 'User can sign in with valid credentials',
    description: 'Authentication happy path.',
    priority: 'critical',
    type: 'smoke',
    tags: ['auth', 'login'],
    createdBy: lead.id,
    steps: [
      { action: 'Open the login page', expectedResult: 'The login form is displayed' },
      { action: 'Submit valid credentials', expectedResult: 'The dashboard is shown' },
    ],
  });
  const checkoutCase = await insertCase({
    projectId: alpha.id,
    title: 'Checkout accepts a saved card',
    description: 'Saved payment methods are selectable.',
    priority: 'high',
    type: 'functional',
    tags: ['checkout'],
    createdBy: lead.id,
    steps: [{ action: 'Select a saved card', expectedResult: 'The order total is shown' }],
  });
  const regressionCase = await insertCase({
    projectId: alpha.id,
    title: 'Tax is recalculated after address change',
    description: 'Regression around tax totals.',
    priority: 'medium',
    type: 'regression',
    tags: ['payments', 'tax'],
    createdBy: tester1.id,
    steps: [{ action: 'Change the billing address', expectedResult: 'Tax updates automatically' }],
  });
  const apiCase = await insertCase({
    projectId: alpha.id,
    title: 'Order API returns 201 for a valid payload',
    description: 'Contract check for order creation.',
    priority: 'low',
    type: 'api',
    tags: ['api'],
    createdBy: tester1.id,
    steps: [{ action: 'POST /orders', expectedResult: 'HTTP 201 with an order id' }],
  });
  const betaCase = await insertCase({
    projectId: beta.id,
    title: 'Admin can archive a user account',
    description: 'Administration flow.',
    priority: 'medium',
    type: 'ui',
    tags: ['admin'],
    createdBy: tester2.id,
    steps: [{ action: 'Archive an account', expectedResult: 'The account becomes inactive' }],
  });

  const suite = (
    await query(
      `INSERT INTO test_suites (project_id, name, description, created_by)
       VALUES ($1, 'Checkout smoke', 'Fast confidence run.', $2) RETURNING *`,
      [alpha.id, lead.id]
    )
  ).rows[0];
  await query(
    `INSERT INTO test_suite_cases (suite_id, test_case_id, position)
     VALUES ($1, $2, 0), ($1, $3, 1)`,
    [suite.id, loginCase.id, checkoutCase.id]
  );

  const now = new Date();
  const failedExecution = await insertExecution({
    testCase: regressionCase,
    assignedTo: tester1.id,
    executedBy: tester1.id,
    status: 'fail',
    comment: 'Tax stayed at the old amount.',
    executedAt: now,
  });
  const passedExecution = await insertExecution({
    testCase: apiCase,
    assignedTo: tester1.id,
    executedBy: tester1.id,
    status: 'pass',
    comment: 'Returned 201 as expected.',
    executedAt: now,
  });
  await query(
    `INSERT INTO defects (project_id, execution_id, test_case_id, title, description, severity, status, reported_by)
     VALUES ($1, $2, $3, 'Tax is not recalculated', 'Changing the address leaves the old tax value.', 'critical', 'open', $4)`,
    [alpha.id, failedExecution.id, regressionCase.id, tester1.id]
  );

  return {
    password: PASSWORD,
    users: { admin, lead, tester1, tester2, tester3, outsider, readonly, inactive },
    projects: { alpha, beta },
    cases: {
      login: loginCase,
      checkout: checkoutCase,
      regression: regressionCase,
      api: apiCase,
      beta: betaCase,
    },
    suite,
    executions: { failed: failedExecution, passed: passedExecution },
  };
}

function authHeader(user) {
  return `Bearer ${signToken(user)}`;
}

module.exports = { seedDatabase, authHeader, PASSWORD };
