const request = require('supertest');
const app = require('../src/app');
const { closePool } = require('../src/config/db');
const { seedDatabase, authHeader } = require('./helpers/fixtures');

let fixtures;
let admin;
let lead;
let tester1;
let readonly;

beforeAll(async () => {
  fixtures = await seedDatabase();
  admin = authHeader(fixtures.users.admin);
  lead = authHeader(fixtures.users.lead);
  tester1 = authHeader(fixtures.users.tester1);
  readonly = authHeader(fixtures.users.readonly);
});

afterAll(async () => {
  await closePool();
});

describe('analytics', () => {
  it('calculates summary statistics for a project', async () => {
    const response = await request(app)
      .get(`/api/analytics/summary?projectId=${fixtures.projects.alpha.id}`)
      .set('Authorization', lead);

    expect(response.status).toBe(200);
    expect(response.headers['x-cache']).toBe('BYPASS');
    expect(response.body.data).toMatchObject({
      total_executions: 2,
      passed: 1,
      failed: 1,
      blocked: 0,
      skipped: 0,
      pending: 0,
      executed: 2,
      pass_rate: 50,
      total_test_cases: 4,
      covered_test_cases: 2,
      coverage: 50,
      total_suites: 1,
      total_defects: 1,
      open_defects: 1,
    });
  });

  it('scopes all-project analytics for admins and membership analytics for others', async () => {
    const all = await request(app).get('/api/analytics/summary').set('Authorization', admin);
    expect(all.status).toBe(200);
    expect(all.body.data).toMatchObject({ total_test_cases: 5, total_executions: 2 });

    const forbidden = await request(app)
      .get(`/api/analytics/summary?projectId=${fixtures.projects.beta.id}`)
      .set('Authorization', lead);
    expect(forbidden.status).toBe(403);

    const outsider = await request(app)
      .get('/api/analytics/summary')
      .set('Authorization', authHeader(fixtures.users.outsider));
    expect(outsider.status).toBe(200);
    expect(outsider.body.data).toMatchObject({
      total_executions: 0,
      total_test_cases: 0,
      total_defects: 0,
      pass_rate: 0,
      coverage: 0,
    });
  });

  it('returns a dense day series for the requested trend window', async () => {
    const response = await request(app)
      .get(`/api/analytics/trends?projectId=${fixtures.projects.alpha.id}&days=7`)
      .set('Authorization', lead);

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(7);
    expect(response.body.data[0].date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(response.body.data.reduce((sum, row) => sum + row.total, 0)).toBe(2);
    expect(response.body.data.reduce((sum, row) => sum + row.passed, 0)).toBe(1);
    expect(response.body.data.reduce((sum, row) => sum + row.failed, 0)).toBe(1);
  });

  it('breaks results down by priority and type', async () => {
    const response = await request(app)
      .get(`/api/analytics/by-priority?projectId=${fixtures.projects.alpha.id}`)
      .set('Authorization', lead);

    expect(response.status).toBe(200);
    expect(response.body.data.priorities).toHaveLength(4);
    expect(response.body.data.types).toHaveLength(6);

    const [critical, , medium, low] = response.body.data.priorities;
    expect(critical.priority).toBe('critical');
    expect(critical.case_count).toBe(1);
    expect(medium).toMatchObject({ priority: 'medium', failed: 1, passRate: 0 });
    expect(low).toMatchObject({ priority: 'low', passed: 1, passRate: 100 });

    const apiType = response.body.data.types.find((row) => row.type === 'api');
    expect(apiType).toMatchObject({ case_count: 1, passed: 1, executed: 1, passRate: 100 });
  });

  it('reports tester progress using assigned, completed and pass-rate metrics', async () => {
    const response = await request(app)
      .get(`/api/analytics/by-tester?projectId=${fixtures.projects.alpha.id}`)
      .set('Authorization', lead);

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0]).toMatchObject({
      id: fixtures.users.tester1.id,
      name: 'Tara Tester',
      role: 'tester',
      assigned: 2,
      completed: 2,
      pending: 0,
      passRate: 50,
      progress: 100,
    });
  });

  it('reports defect severity, lifecycle and density', async () => {
    const response = await request(app)
      .get(`/api/analytics/defects?projectId=${fixtures.projects.alpha.id}`)
      .set('Authorization', lead);

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ total: 1, open: 1 });
    expect(response.body.data.bySeverity).toHaveLength(4);
    expect(response.body.data.byStatus).toHaveLength(5);
    expect(response.body.data.bySeverity.find((row) => row.severity === 'critical').count).toBe(1);
    expect(response.body.data.byStatus.find((row) => row.status === 'open').count).toBe(1);
    expect(response.body.data.density).toEqual({
      perTestCase: 0.25,
      per100Executions: 50,
      testCases: 4,
      executions: 2,
    });
  });

  it('allows read-only and tester roles to view analytics', async () => {
    expect(
      (await request(app).get('/api/analytics/summary').set('Authorization', readonly)).status
    ).toBe(200);
    expect(
      (await request(app).get('/api/analytics/summary').set('Authorization', tester1)).status
    ).toBe(200);
  });

  it('validates the analytics window and requires authentication', async () => {
    const invalidWindow = await request(app)
      .get(`/api/analytics/trends?projectId=${fixtures.projects.alpha.id}&days=0`)
      .set('Authorization', lead);
    expect(invalidWindow.status).toBe(400);

    const anonymous = await request(app).get('/api/analytics/summary');
    expect(anonymous.status).toBe(401);
  });
});
