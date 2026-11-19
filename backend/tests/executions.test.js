const request = require('supertest');
const app = require('../src/app');
const { closePool } = require('../src/config/db');
const { seedDatabase, authHeader } = require('./helpers/fixtures');

let fixtures;
let admin;
let lead;
let tester1;
let tester3;
let readonly;

beforeAll(async () => {
  fixtures = await seedDatabase();
  admin = authHeader(fixtures.users.admin);
  lead = authHeader(fixtures.users.lead);
  tester1 = authHeader(fixtures.users.tester1);
  tester3 = authHeader(fixtures.users.tester3);
  readonly = authHeader(fixtures.users.readonly);
});

afterAll(async () => {
  await closePool();
});

async function assignRun(testCaseIds = [fixtures.cases.login.id, fixtures.cases.checkout.id]) {
  return request(app)
    .post('/api/testexecutions/assign')
    .set('Authorization', lead)
    .send({ testCaseIds, assignedTo: fixtures.users.tester1.id });
}

describe('execution assignment and results', () => {
  it('assigns a run and makes it visible to the assigned tester', async () => {
    const assigned = await assignRun();
    expect(assigned.status).toBe(201);
    expect(assigned.body.data.created).toBe(2);
    expect(assigned.body.data.runId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
    );
    expect(assigned.body.data.executions.every((row) => row.status === 'pending')).toBe(true);

    const mine = await request(app)
      .get('/api/testexecutions?assignedTo=me&status=pending')
      .set('Authorization', tester1);
    expect(mine.status).toBe(200);
    expect(mine.body.meta.total).toBe(2);
    expect(mine.body.data[0].assigned_to_name).toBe('Tara Tester');

    const otherProjectTester = await request(app)
      .get('/api/testexecutions?assignedTo=me')
      .set('Authorization', authHeader(fixtures.users.tester2));
    expect(otherProjectTester.status).toBe(200);
    expect(otherProjectTester.body.meta.total).toBe(0);

    fixtures.assignedRun = assigned.body.data;
  });

  it('rejects assignment to an inactive user and across projects', async () => {
    const inactive = await request(app)
      .post('/api/testexecutions/assign')
      .set('Authorization', lead)
      .send({ testCaseIds: [fixtures.cases.login.id], assignedTo: fixtures.users.inactive.id });
    expect(inactive.status).toBe(400);

    const mixedProject = await request(app)
      .post('/api/testexecutions/assign')
      .set('Authorization', admin)
      .send({
        testCaseIds: [fixtures.cases.login.id, fixtures.cases.beta.id],
        assignedTo: fixtures.users.tester1.id,
      });
    expect(mixedProject.status).toBe(400);
  });

  it('prevents one tester from executing another tester’s assignment', async () => {
    const executionId = fixtures.assignedRun.executions[0].id;
    const response = await request(app)
      .patch(`/api/testexecutions/${executionId}`)
      .set('Authorization', tester3)
      .send({ status: 'pass' });
    expect(response.status).toBe(403);
    expect(response.body.error.message).toMatch(/assigned to another tester/i);
  });

  it('records results in an append-only history with comments', async () => {
    const executionId = fixtures.assignedRun.executions[0].id;

    const pass = await request(app)
      .patch(`/api/testexecutions/${executionId}`)
      .set('Authorization', tester1)
      .send({ status: 'pass', comment: 'Works on staging.' });
    expect(pass.status).toBe(200);
    expect(pass.body.data.status).toBe('pass');
    expect(pass.body.data.comment).toBe('Works on staging.');
    expect(pass.body.data.executed_by_name).toBe('Tara Tester');
    expect(pass.body.data.steps.length).toBeGreaterThan(0);

    const blocked = await request(app)
      .patch(`/api/testexecutions/${executionId}`)
      .set('Authorization', tester1)
      .send({ status: 'blocked', comment: 'Environment went down.' });
    expect(blocked.status).toBe(200);
    expect(blocked.body.data.status).toBe('blocked');

    const history = await request(app)
      .get(`/api/testexecutions/${executionId}/history`)
      .set('Authorization', tester1);
    expect(history.status).toBe(200);
    expect(history.body.meta.total).toBe(3);
    expect(history.body.data[0].new_status).toBe('blocked');
    expect(history.body.data[0].old_status).toBe('pass');
    expect(history.body.data[1].new_status).toBe('pass');
    expect(history.body.data[1].old_status).toBe('pending');
    expect(history.body.data[2].new_status).toBe('pending');
    expect(history.body.data[0].changed_by_name).toBe('Tara Tester');
    expect(history.body.data[2].changed_by_name).toBe('Leah Lead');

    const comment = await request(app)
      .post(`/api/testexecutions/${executionId}/comments`)
      .set('Authorization', tester1)
      .send({ body: 'Retested after the environment recovered.' });
    expect(comment.status).toBe(201);
    expect(comment.body.data.user_name).toBe('Tara Tester');

    const comments = await request(app)
      .get(`/api/testexecutions/${executionId}/comments`)
      .set('Authorization', tester1);
    expect(comments.body.data).toHaveLength(1);
    expect(comments.body.data[0].body).toContain('environment recovered');

    const readonlyComment = await request(app)
      .post(`/api/testexecutions/${executionId}/comments`)
      .set('Authorization', readonly)
      .send({ body: 'Should be rejected' });
    expect(readonlyComment.status).toBe(403);
  });

  it('supports attachments and blocks unsafe file extensions', async () => {
    const executionId = fixtures.assignedRun.executions[1].id;

    const upload = await request(app)
      .post(`/api/testexecutions/${executionId}/attachments`)
      .set('Authorization', tester1)
      .attach('file', Buffer.from('console output'), {
        filename: 'run.log',
        contentType: 'text/plain',
      });
    expect(upload.status).toBe(201);
    expect(upload.body.data.original_name).toBe('run.log');
    expect(upload.body.data.size).toBeGreaterThan(0);

    const list = await request(app)
      .get(`/api/testexecutions/${executionId}/attachments`)
      .set('Authorization', tester1);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].uploaded_by_name).toBe('Tara Tester');

    const download = await request(app)
      .get(`/api/testexecutions/${executionId}/attachments/${upload.body.data.id}/download`)
      .set('Authorization', tester1);
    expect(download.status).toBe(200);
    expect(download.headers['content-disposition']).toContain('run.log');

    const missing = await request(app)
      .get(`/api/testexecutions/${executionId}/attachments/999999/download`)
      .set('Authorization', tester1);
    expect(missing.status).toBe(404);

    const unsafe = await request(app)
      .post(`/api/testexecutions/${executionId}/attachments`)
      .set('Authorization', tester1)
      .attach('file', Buffer.from('MZ'), {
        filename: 'malware.exe',
        contentType: 'application/octet-stream',
      });
    expect(unsafe.status).toBe(400);

    const readonlyUpload = await request(app)
      .post(`/api/testexecutions/${executionId}/attachments`)
      .set('Authorization', readonly)
      .attach('file', Buffer.from('nope'), { filename: 'note.txt', contentType: 'text/plain' });
    expect(readonlyUpload.status).toBe(403);
  });

  it('creates defects only from failed executions and updates their lifecycle', async () => {
    const fromFailure = await request(app)
      .post('/api/defects')
      .set('Authorization', tester1)
      .send({
        projectId: fixtures.projects.alpha.id,
        executionId: fixtures.executions.failed.id,
        title: 'Tax calculation is stale',
        description: 'Reproduced on staging.',
        severity: 'high',
      });
    expect(fromFailure.status).toBe(201);
    expect(fromFailure.body.data.test_case_id).toBe(fixtures.cases.regression.id);
    expect(fromFailure.body.data.project_name).toBe('Atlas Checkout');

    const fromPass = await request(app)
      .post('/api/defects')
      .set('Authorization', tester1)
      .send({
        projectId: fixtures.projects.alpha.id,
        executionId: fixtures.executions.passed.id,
        title: 'Cannot file a defect from a passing run',
      });
    expect(fromPass.status).toBe(400);

    const update = await request(app)
      .patch(`/api/defects/${fromFailure.body.data.id}`)
      .set('Authorization', tester1)
      .send({ status: 'resolved', severity: 'critical' });
    expect(update.status).toBe(200);
    expect(update.body.data.status).toBe('resolved');
    expect(update.body.data.severity).toBe('critical');

    const list = await request(app)
      .get(`/api/defects?projectId=${fixtures.projects.alpha.id}&severity=critical`)
      .set('Authorization', lead);
    expect(list.body.meta.total).toBe(2);

    const forbidden = await request(app)
      .post('/api/defects')
      .set('Authorization', readonly)
      .send({ projectId: fixtures.projects.alpha.id, title: 'Read-only defect attempt' });
    expect(forbidden.status).toBe(403);
  });
});

describe('suite runs', () => {
  it('runs a suite, tracks progress and produces a report', async () => {
    const run = await request(app)
      .post(`/api/suites/${fixtures.suite.id}/execute`)
      .set('Authorization', lead)
      .send({ assignedTo: fixtures.users.tester1.id });
    expect(run.status).toBe(201);
    expect(run.body.data.created).toBe(2);

    const { runId } = run.body.data;

    const progress = await request(app)
      .get(`/api/testexecutions/progress?runId=${runId}`)
      .set('Authorization', tester1);
    expect(progress.status).toBe(200);
    expect(progress.body.data).toMatchObject({
      total: 2,
      completed: 0,
      pending: 2,
      passed: 0,
      completion: 0,
    });

    const runItems = await request(app)
      .get(`/api/testexecutions?runId=${runId}`)
      .set('Authorization', tester1);
    expect(runItems.body.meta.total).toBe(2);
    expect(runItems.body.data.every((row) => row.suite_name === 'Checkout smoke')).toBe(true);

    const first = runItems.body.data[0];
    await request(app)
      .patch(`/api/testexecutions/${first.id}`)
      .set('Authorization', tester1)
      .send({ status: 'pass', comment: 'Suite step passed.' });

    const halfway = await request(app)
      .get(`/api/testexecutions/progress?runId=${runId}`)
      .set('Authorization', tester1);
    expect(halfway.body.data).toMatchObject({ total: 2, completed: 1, pending: 1, completion: 50 });

    const report = await request(app)
      .get(`/api/suites/${fixtures.suite.id}/report`)
      .set('Authorization', lead);
    expect(report.status).toBe(200);
    expect(report.body.data.caseCount).toBe(2);
    expect(report.body.data.totals.pass).toBe(1);
    expect(report.body.data.totals.pending).toBe(1);
    expect(report.body.data.passRate).toBe(100);
    expect(report.body.data.cases).toHaveLength(2);
  });

  it('prevents testers from starting a run assigned to someone else', async () => {
    const response = await request(app)
      .post(`/api/suites/${fixtures.suite.id}/execute`)
      .set('Authorization', tester3)
      .send({ assignedTo: fixtures.users.tester1.id });
    expect(response.status).toBe(403);
  });

  it('rejects running a suite in another project', async () => {
    const response = await request(app)
      .post(`/api/suites/${fixtures.suite.id}/execute`)
      .set('Authorization', authHeader(fixtures.users.tester2))
      .send({});
    expect(response.status).toBe(403);
  });
});
