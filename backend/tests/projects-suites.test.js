const request = require('supertest');
const app = require('../src/app');
const { closePool } = require('../src/config/db');
const { seedDatabase, authHeader } = require('./helpers/fixtures');

let fixtures;
let admin;
let lead;
let tester1;
let tester2;
let readonly;

beforeAll(async () => {
  fixtures = await seedDatabase();
  admin = authHeader(fixtures.users.admin);
  lead = authHeader(fixtures.users.lead);
  tester1 = authHeader(fixtures.users.tester1);
  tester2 = authHeader(fixtures.users.tester2);
  readonly = authHeader(fixtures.users.readonly);
});

afterAll(async () => {
  await closePool();
});

describe('projects', () => {
  it('creates a project and automatically adds the creator as a member', async () => {
    const response = await request(app)
      .post('/api/projects')
      .set('Authorization', lead)
      .send({
        name: 'Mobile Wallet',
        description: 'iOS and Android wallet flows.',
        version: '0.9.0',
      });

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      name: 'Mobile Wallet',
      status: 'active',
      created_by: fixtures.users.lead.id,
      created_by_name: 'Leah Lead',
    });

    const members = await request(app)
      .get(`/api/projects/${response.body.data.id}/members`)
      .set('Authorization', lead);
    expect(members.body.data.map((member) => member.id)).toEqual([fixtures.users.lead.id]);

    fixtures.newProject = response.body.data;
  });

  it('updates project fields and validates payloads', async () => {
    const update = await request(app)
      .put(`/api/projects/${fixtures.newProject.id}`)
      .set('Authorization', lead)
      .send({ status: 'on_hold', version: '1.0.0' });
    expect(update.status).toBe(200);
    expect(update.body.data.status).toBe('on_hold');
    expect(update.body.data.version).toBe('1.0.0');

    const invalid = await request(app)
      .put(`/api/projects/${fixtures.newProject.id}`)
      .set('Authorization', lead)
      .send({ status: 'paused' });
    expect(invalid.status).toBe(400);

    const unknown = await request(app)
      .post('/api/projects')
      .set('Authorization', lead)
      .send({ name: 'Unknown field project', ownerId: 5 });
    expect(unknown.status).toBe(400);
  });

  it('manages project membership and refuses to remove the final member', async () => {
    const added = await request(app)
      .post(`/api/projects/${fixtures.newProject.id}/members`)
      .set('Authorization', lead)
      .send({ userId: fixtures.users.tester1.id });
    expect(added.status).toBe(201);
    expect(added.body.data).toHaveLength(2);

    const duplicated = await request(app)
      .post(`/api/projects/${fixtures.newProject.id}/members`)
      .set('Authorization', lead)
      .send({ userId: fixtures.users.tester1.id });
    expect(duplicated.status).toBe(201);
    expect(duplicated.body.data).toHaveLength(2);

    const removeTester = await request(app)
      .delete(`/api/projects/${fixtures.newProject.id}/members/${fixtures.users.tester1.id}`)
      .set('Authorization', lead);
    expect(removeTester.status).toBe(200);
    expect(removeTester.body.data).toHaveLength(1);

    const removeLast = await request(app)
      .delete(`/api/projects/${fixtures.newProject.id}/members/${fixtures.users.lead.id}`)
      .set('Authorization', lead);
    expect(removeLast.status).toBe(400);

    const inactive = await request(app)
      .post(`/api/projects/${fixtures.newProject.id}/members`)
      .set('Authorization', lead)
      .send({ userId: fixtures.users.inactive.id });
    expect(inactive.status).toBe(400);
  });

  it('enforces project management permissions', async () => {
    const testerAttempt = await request(app)
      .post('/api/projects')
      .set('Authorization', tester1)
      .send({ name: 'Tester project' });
    expect(testerAttempt.status).toBe(403);

    const readonlyAttempt = await request(app)
      .put(`/api/projects/${fixtures.projects.alpha.id}`)
      .set('Authorization', readonly)
      .send({ name: 'Readonly rename' });
    expect(readonlyAttempt.status).toBe(403);

    const adminUpdate = await request(app)
      .put(`/api/projects/${fixtures.projects.beta.id}`)
      .set('Authorization', admin)
      .send({ description: 'Updated by an administrator.' });
    expect(adminUpdate.status).toBe(200);

    const betaForLead = await request(app)
      .get(`/api/projects/${fixtures.projects.beta.id}`)
      .set('Authorization', lead);
    expect(betaForLead.status).toBe(403);

    const betaForTester2 = await request(app)
      .get(`/api/projects/${fixtures.projects.beta.id}`)
      .set('Authorization', tester2);
    expect(betaForTester2.status).toBe(200);
  });
});

describe('suites', () => {
  it('creates a suite and manages its cases', async () => {
    const created = await request(app)
      .post('/api/suites')
      .set('Authorization', lead)
      .send({
        projectId: fixtures.projects.alpha.id,
        name: 'Payments regression',
        description: 'Nightly payment checks.',
      });

    expect(created.status).toBe(201);
    expect(created.body.data.project_name).toBe('Atlas Checkout');
    expect(created.body.data.case_count).toBe(0);
    fixtures.newSuite = created.body.data;

    const added = await request(app)
      .post(`/api/suites/${fixtures.newSuite.id}/cases`)
      .set('Authorization', lead)
      .send({ testCaseIds: [fixtures.cases.regression.id, fixtures.cases.api.id] });
    expect(added.status).toBe(201);
    expect(added.body.data).toHaveLength(2);
    expect(added.body.data[0].position).toBe(0);

    const wrongProject = await request(app)
      .post(`/api/suites/${fixtures.newSuite.id}/cases`)
      .set('Authorization', admin)
      .send({ testCaseIds: [fixtures.cases.beta.id] });
    expect(wrongProject.status).toBe(400);

    const removed = await request(app)
      .delete(`/api/suites/${fixtures.newSuite.id}/cases/${fixtures.cases.api.id}`)
      .set('Authorization', lead);
    expect(removed.status).toBe(200);
    expect(removed.body.data).toHaveLength(1);

    const removedAgain = await request(app)
      .delete(`/api/suites/${fixtures.newSuite.id}/cases/${fixtures.cases.api.id}`)
      .set('Authorization', lead);
    expect(removedAgain.status).toBe(404);

    const emptyReport = await request(app)
      .get(`/api/suites/${fixtures.newSuite.id}/report`)
      .set('Authorization', lead);
    expect(emptyReport.status).toBe(200);
    expect(emptyReport.body.data.caseCount).toBe(1);
    expect(emptyReport.body.data.totals.not_run).toBe(1);
  });

  it('refuses to run an empty suite', async () => {
    const created = await request(app)
      .post('/api/suites')
      .set('Authorization', lead)
      .send({ projectId: fixtures.projects.alpha.id, name: 'Empty suite' });

    const response = await request(app)
      .post(`/api/suites/${created.body.data.id}/execute`)
      .set('Authorization', lead)
      .send({});
    expect(response.status).toBe(400);
    expect(response.body.error.message).toMatch(/empty suite/i);

    await request(app)
      .delete(`/api/suites/${created.body.data.id}`)
      .set('Authorization', lead);
  });

  it('updates and deletes suites while respecting permissions', async () => {
    const update = await request(app)
      .put(`/api/suites/${fixtures.newSuite.id}`)
      .set('Authorization', lead)
      .send({ name: 'Payments regression (nightly)' });
    expect(update.status).toBe(200);
    expect(update.body.data.name).toContain('nightly');

    const testerAttempt = await request(app)
      .put(`/api/suites/${fixtures.newSuite.id}`)
      .set('Authorization', tester1)
      .send({ name: 'Tester rename' });
    expect(testerAttempt.status).toBe(403);

    const crossProject = await request(app)
      .get(`/api/suites/${fixtures.newSuite.id}`)
      .set('Authorization', tester2);
    expect(crossProject.status).toBe(403);

    const list = await request(app)
      .get(`/api/suites?projectId=${fixtures.projects.alpha.id}`)
      .set('Authorization', lead);
    expect(list.status).toBe(200);
    expect(list.body.meta.total).toBeGreaterThanOrEqual(2);

    const removed = await request(app)
      .delete(`/api/suites/${fixtures.newSuite.id}`)
      .set('Authorization', lead);
    expect(removed.status).toBe(200);

    const gone = await request(app)
      .get(`/api/suites/${fixtures.newSuite.id}`)
      .set('Authorization', lead);
    expect(gone.status).toBe(404);
  });
});
