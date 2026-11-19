const request = require('supertest');
const app = require('../src/app');
const { closePool } = require('../src/config/db');
const { seedDatabase, authHeader } = require('./helpers/fixtures');

let fixtures;

beforeAll(async () => {
  fixtures = await seedDatabase();
});

afterAll(async () => {
  await closePool();
});

const get = (user, path) => request(app).get(path).set('Authorization', authHeader(user));
const post = (user, path) => request(app).post(path).set('Authorization', authHeader(user));

describe('role-based access control', () => {
  it('lets every role read test cases but only managers write them', async () => {
    const read = await get(fixtures.users.readonly, '/api/testcases');
    expect(read.status).toBe(200);

    const testerWrite = await post(fixtures.users.tester1, '/api/testcases').send({
      projectId: fixtures.projects.alpha.id,
      title: 'Tester should not be able to create this',
    });
    expect(testerWrite.status).toBe(403);

    const readonlyWrite = await post(fixtures.users.readonly, '/api/testcases').send({
      projectId: fixtures.projects.alpha.id,
      title: 'Read-only should not be able to create this',
    });
    expect(readonlyWrite.status).toBe(403);

    const leadWrite = await post(fixtures.users.lead, '/api/testcases').send({
      projectId: fixtures.projects.alpha.id,
      title: 'Lead can create a test case',
    });
    expect(leadWrite.status).toBe(201);
  });

  it('restricts user administration to admins', async () => {
    expect((await get(fixtures.users.tester1, '/api/users')).status).toBe(403);
    expect((await get(fixtures.users.lead, '/api/users')).status).toBe(403);
    expect((await get(fixtures.users.readonly, '/api/users')).status).toBe(403);

    const admin = await get(fixtures.users.admin, '/api/users');
    expect(admin.status).toBe(200);
    expect(admin.body.meta.total).toBeGreaterThanOrEqual(7);
  });

  it('restricts the assignable user list to roles that can assign work', async () => {
    expect((await get(fixtures.users.tester1, '/api/users/assignable')).status).toBe(403);

    const lead = await get(fixtures.users.lead, '/api/users/assignable');
    expect(lead.status).toBe(200);
    expect(lead.body.data.every((user) => user.role !== 'read-only')).toBe(true);
  });

  it('scopes projects and test cases to project membership for non-admins', async () => {
    expect((await get(fixtures.users.lead, `/api/projects/${fixtures.projects.alpha.id}`)).status).toBe(200);
    expect((await get(fixtures.users.lead, `/api/projects/${fixtures.projects.beta.id}`)).status).toBe(403);
    expect((await get(fixtures.users.admin, `/api/projects/${fixtures.projects.beta.id}`)).status).toBe(200);

    const testerProjects = await get(fixtures.users.tester2, '/api/projects');
    expect(testerProjects.status).toBe(200);
    expect(testerProjects.body.data.map((project) => project.id)).toEqual([fixtures.projects.beta.id]);

    const outsiderCases = await get(fixtures.users.outsider, '/api/testcases');
    expect(outsiderCases.status).toBe(200);
    expect(outsiderCases.body.data).toEqual([]);

    const explicitForbidden = await get(
      fixtures.users.outsider,
      `/api/testcases?projectId=${fixtures.projects.alpha.id}`
    );
    expect(explicitForbidden.status).toBe(403);

    const crossProjectRead = await get(
      fixtures.users.lead,
      `/api/testcases/${fixtures.cases.beta.id}`
    );
    expect(crossProjectRead.status).toBe(403);
    expect((await get(fixtures.users.admin, `/api/testcases/${fixtures.cases.beta.id}`)).status).toBe(200);
  });

  it('blocks testers from assigning work to other people', async () => {
    const assign = await post(fixtures.users.tester1, '/api/testexecutions/assign').send({
      testCaseIds: [fixtures.cases.login.id],
      assignedTo: fixtures.users.tester3.id,
    });
    expect(assign.status).toBe(403);
  });

  it('blocks read-only users from executing tests', async () => {
    const response = await request(app)
      .patch(`/api/testexecutions/${fixtures.executions.passed.id}`)
      .set('Authorization', authHeader(fixtures.users.readonly))
      .send({ status: 'pass' });
    expect(response.status).toBe(403);
  });
});

describe('admin user management', () => {
  it('changes a role and enforces the last-admin and self guardrails', async () => {
    const promote = await request(app)
      .patch(`/api/users/${fixtures.users.tester2.id}/role`)
      .set('Authorization', authHeader(fixtures.users.admin))
      .send({ role: 'test-lead' });
    expect(promote.status).toBe(200);
    expect(promote.body.data.role).toBe('test-lead');

    const demotedTesterCanAssign = await get(fixtures.users.tester2, '/api/users/assignable');
    // Now a test lead, so the permission check passes; project scoping still applies elsewhere.
    expect(demotedTesterCanAssign.status).toBe(200);

    const selfDemote = await request(app)
      .patch(`/api/users/${fixtures.users.admin.id}/role`)
      .set('Authorization', authHeader(fixtures.users.admin))
      .send({ role: 'tester' });
    expect(selfDemote.status).toBe(400);

    const selfDeactivate = await request(app)
      .patch(`/api/users/${fixtures.users.admin.id}/status`)
      .set('Authorization', authHeader(fixtures.users.admin))
      .send({ isActive: false });
    expect(selfDeactivate.status).toBe(400);
  });

  it('deactivates an account and immediately invalidates its tokens', async () => {
    const deactivate = await request(app)
      .patch(`/api/users/${fixtures.users.outsider.id}/status`)
      .set('Authorization', authHeader(fixtures.users.admin))
      .send({ isActive: false });
    expect(deactivate.status).toBe(200);
    expect(deactivate.body.data.is_active).toBe(false);

    const blocked = await get(fixtures.users.outsider, '/api/testcases');
    expect(blocked.status).toBe(401);

    const reactivate = await request(app)
      .patch(`/api/users/${fixtures.users.outsider.id}/status`)
      .set('Authorization', authHeader(fixtures.users.admin))
      .send({ isActive: true });
    expect(reactivate.status).toBe(200);
  });

  it('rejects invalid roles and non-boolean status payloads', async () => {
    const invalidRole = await request(app)
      .patch(`/api/users/${fixtures.users.tester1.id}/role`)
      .set('Authorization', authHeader(fixtures.users.admin))
      .send({ role: 'superuser' });
    expect(invalidRole.status).toBe(400);

    const invalidStatus = await request(app)
      .patch(`/api/users/${fixtures.users.tester1.id}/status`)
      .set('Authorization', authHeader(fixtures.users.admin))
      .send({ isActive: 'no' });
    expect(invalidStatus.status).toBe(400);
  });
});
