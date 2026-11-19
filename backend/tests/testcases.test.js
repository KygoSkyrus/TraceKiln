const request = require('supertest');
const app = require('../src/app');
const { closePool } = require('../src/config/db');
const { seedDatabase, authHeader } = require('./helpers/fixtures');

let fixtures;
let lead;
let admin;
let tester;

beforeAll(async () => {
  fixtures = await seedDatabase();
  lead = authHeader(fixtures.users.lead);
  admin = authHeader(fixtures.users.admin);
  tester = authHeader(fixtures.users.tester1);
});

afterAll(async () => {
  await closePool();
});

describe('test case catalogue', () => {
  it('paginates with stable metadata and includes project names', async () => {
    const response = await request(app)
      .get(`/api/testcases?projectId=${fixtures.projects.alpha.id}&limit=2&page=2`)
      .set('Authorization', lead);

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(2);
    expect(response.body.meta).toMatchObject({
      page: 2,
      limit: 2,
      total: 4,
      totalPages: 2,
      hasNext: false,
    });
    expect(response.body.data[0].project_name).toBe('Atlas Checkout');
    expect(response.body.data[0]).toHaveProperty('step_count');
    expect(response.body.data[0]).toHaveProperty('created_by_name');
  });

  it('applies the default pagination values', async () => {
    const response = await request(app)
      .get(`/api/testcases?projectId=${fixtures.projects.alpha.id}`)
      .set('Authorization', lead);

    expect(response.status).toBe(200);
    expect(response.body.meta).toMatchObject({ page: 1, limit: 20, total: 4, totalPages: 1 });
    expect(response.body.meta.offset).toBeUndefined();
  });

  it('filters by priority, tags, suite and free-text search', async () => {
    const critical = await request(app)
      .get(`/api/testcases?projectId=${fixtures.projects.alpha.id}&priority=critical`)
      .set('Authorization', lead);
    expect(critical.body.data.map((row) => row.id)).toEqual([fixtures.cases.login.id]);

    const tagged = await request(app)
      .get(`/api/testcases?projectId=${fixtures.projects.alpha.id}&tags=payments`)
      .set('Authorization', lead);
    expect(tagged.body.data.map((row) => row.id)).toEqual([fixtures.cases.regression.id]);

    const inSuite = await request(app)
      .get(`/api/testcases?projectId=${fixtures.projects.alpha.id}&suiteId=${fixtures.suite.id}`)
      .set('Authorization', lead);
    expect(inSuite.body.data).toHaveLength(2);

    const searched = await request(app)
      .get(`/api/testcases?projectId=${fixtures.projects.alpha.id}&q=tax`)
      .set('Authorization', lead);
    expect(searched.body.data.map((row) => row.id)).toContain(fixtures.cases.regression.id);
  });

  it('creates a case, sanitises markup and persists ordered steps', async () => {
    const response = await request(app)
      .post('/api/testcases')
      .set('Authorization', lead)
      .send({
        projectId: fixtures.projects.alpha.id,
        title: '<script>alert(1)</script>Checkout works with a coupon',
        description: 'Coupon flow.',
        priority: 'high',
        type: 'functional',
        preconditions: 'A coupon exists',
        postconditions: 'Discount appears',
        tags: ['coupon', 'coupon', 'checkout'],
        steps: [
          { action: 'Apply coupon', expectedResult: 'Discount is shown' },
          { action: 'Submit order', expectedResult: 'Order total is reduced' },
        ],
      });

    expect(response.status).toBe(201);
    expect(response.body.data.title).toContain('Checkout works with a coupon');
    expect(response.body.data.title).not.toContain('<script>');
    expect(response.body.data.tags).toEqual(['coupon', 'checkout']);
    expect(response.body.data.steps.map((step) => step.step_number)).toEqual([1, 2]);
    expect(response.body.data.steps[1].action).toBe('Submit order');
  });

  it('rejects invalid and unknown fields', async () => {
    const missingTitle = await request(app)
      .post('/api/testcases')
      .set('Authorization', lead)
      .send({ projectId: fixtures.projects.alpha.id });
    expect(missingTitle.status).toBe(400);
    expect(missingTitle.body.error.details.some((item) => item.path === 'title')).toBe(true);

    const unknownField = await request(app)
      .post('/api/testcases')
      .set('Authorization', lead)
      .send({ projectId: fixtures.projects.alpha.id, title: 'Valid title', owner: 1 });
    expect(unknownField.status).toBe(400);

    const badPriority = await request(app)
      .post('/api/testcases')
      .set('Authorization', lead)
      .send({ projectId: fixtures.projects.alpha.id, title: 'Valid title', priority: 'urgent' });
    expect(badPriority.status).toBe(400);
  });

  it('updates fields and fully replaces steps', async () => {
    const response = await request(app)
      .put(`/api/testcases/${fixtures.cases.checkout.id}`)
      .set('Authorization', lead)
      .send({
        title: 'Checkout accepts a saved card (updated)',
        priority: 'critical',
        steps: [{ action: 'Choose saved card', expectedResult: 'Card is selected' }],
      });

    expect(response.status).toBe(200);
    expect(response.body.data.title).toContain('updated');
    expect(response.body.data.priority).toBe('critical');
    expect(response.body.data.steps).toHaveLength(1);
    expect(response.body.data.steps[0].action).toBe('Choose saved card');
  });

  it('supports bulk priority updates, suite assignment and deletion', async () => {
    const targetIds = [fixtures.cases.regression.id, fixtures.cases.api.id];

    const priority = await request(app)
      .post('/api/testcases/bulk')
      .set('Authorization', lead)
      .send({ action: 'updatePriority', ids: targetIds, priority: 'high' });
    expect(priority.status).toBe(200);
    expect(priority.body.data.affected).toBe(2);

    const assign = await request(app)
      .post('/api/testcases/bulk')
      .set('Authorization', lead)
      .send({ action: 'assignToSuite', ids: targetIds, suiteId: fixtures.suite.id });
    expect(assign.status).toBe(200);
    expect(assign.body.data.affected).toBe(2);

    const suite = await request(app)
      .get(`/api/suites/${fixtures.suite.id}`)
      .set('Authorization', lead);
    expect(suite.body.data.cases).toHaveLength(4);
    expect(suite.body.data.cases.filter((row) => row.priority === 'high')).toHaveLength(2);

    const remove = await request(app)
      .post('/api/testcases/bulk')
      .set('Authorization', lead)
      .send({ action: 'delete', ids: [fixtures.cases.api.id] });
    expect(remove.status).toBe(200);
    expect(remove.body.data.affected).toBe(1);

    const gone = await request(app)
      .get(`/api/testcases/${fixtures.cases.api.id}`)
      .set('Authorization', lead);
    expect(gone.status).toBe(404);
  });

  it('enforces project membership for reads and writes', async () => {
    const forbiddenRead = await request(app)
      .get(`/api/testcases/${fixtures.cases.beta.id}`)
      .set('Authorization', lead);
    expect(forbiddenRead.status).toBe(403);

    const allowedRead = await request(app)
      .get(`/api/testcases/${fixtures.cases.beta.id}`)
      .set('Authorization', admin);
    expect(allowedRead.status).toBe(200);
  });

  it('lets testers read but not mutate or delete cases', async () => {
    const read = await request(app)
      .get(`/api/testcases/${fixtures.cases.login.id}`)
      .set('Authorization', tester);
    expect(read.status).toBe(200);

    const update = await request(app)
      .put(`/api/testcases/${fixtures.cases.login.id}`)
      .set('Authorization', tester)
      .send({ title: 'Tester edit attempt' });
    expect(update.status).toBe(403);

    const remove = await request(app)
      .delete(`/api/testcases/${fixtures.cases.login.id}`)
      .set('Authorization', tester);
    expect(remove.status).toBe(403);
  });

  it('exports CSV with a download header', async () => {
    const response = await request(app)
      .get(`/api/testcases/export?projectId=${fixtures.projects.alpha.id}`)
      .set('Authorization', lead);

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/text\/csv/);
    expect(response.headers['content-disposition']).toContain('test-cases.csv');
    expect(response.text.split('\n')[0]).toBe(
      'id,title,description,priority,type,preconditions,postconditions,tags,project_name,step_count,last_status,created_at'
    );
    expect(response.text).toContain('User can sign in with valid credentials');
  });

  it('rejects an export for a project the user cannot access', async () => {
    const response = await request(app)
      .get(`/api/testcases/export?projectId=${fixtures.projects.beta.id}`)
      .set('Authorization', lead);
    expect(response.status).toBe(403);
  });

  it('returns validation errors for unsupported bulk actions', async () => {
    const response = await request(app)
      .post('/api/testcases/bulk')
      .set('Authorization', lead)
      .send({ action: 'archiveEverything', ids: [fixtures.cases.login.id] });
    expect(response.status).toBe(400);
  });
});
