const request = require('supertest');
const app = require('../src/app');
const { closePool, query } = require('../src/config/db');
const { seedDatabase, authHeader } = require('./helpers/fixtures');

let fixtures;
let lead;

beforeAll(async () => {
  fixtures = await seedDatabase();
  lead = authHeader(fixtures.users.lead);
});

afterAll(async () => {
  await closePool();
});

describe('transport and input hardening', () => {
  it('sets security headers and hides the framework banner', async () => {
    const response = await request(app).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.headers['x-powered-by']).toBeUndefined();
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['content-security-policy']).toContain("default-src 'self'");
  });

  it('allows the configured client origin and rejects others', async () => {
    const allowed = await request(app)
      .get('/api/health')
      .set('Origin', 'http://localhost:5173');
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');

    const blocked = await request(app)
      .get('/api/health')
      .set('Origin', 'http://evil.example.com');
    expect(blocked.status).toBe(403);
  });

  it('rejects malformed JSON and oversized payloads', async () => {
    const malformed = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":');
    expect(malformed.status).toBe(400);

    const oversized = await request(app)
      .post('/api/auth/login')
      .send({ email: 'x@test.local', password: 'a'.repeat(1024 * 1024 + 10) });
    expect(oversized.status).toBe(413);
  });

  it('returns a JSON 404 for unknown routes', async () => {
    const response = await request(app).get('/api/does-not-exist').set('Authorization', lead);
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('treats SQL metacharacters as data rather than SQL', async () => {
    const response = await request(app)
      .get('/api/testcases')
      .query({ projectId: fixtures.projects.alpha.id, q: "' OR 1=1 --" })
      .set('Authorization', lead);

    expect(response.status).toBe(200);
    expect(response.body.meta.total).toBe(0);
    expect(response.body.data).toEqual([]);

    const stillWorks = await request(app)
      .get('/api/testcases')
      .set('Authorization', lead);
    expect(stillWorks.status).toBe(200);
    expect(stillWorks.body.meta.total).toBe(4);
  });

  it('rejects invalid pagination, enum and UUID values', async () => {
    expect(
      (await request(app).get('/api/testcases?limit=101').set('Authorization', lead)).status
    ).toBe(400);
    expect(
      (await request(app).get('/api/testcases?page=0').set('Authorization', lead)).status
    ).toBe(400);
    expect(
      (await request(app).get('/api/testexecutions?runId=not-a-uuid').set('Authorization', lead))
        .status
    ).toBe(400);
    expect(
      (await request(app).get('/api/defects?severity=catastrophic').set('Authorization', lead))
        .status
    ).toBe(400);
  });

  it('rejects tampered tokens', async () => {
    const token = lead.replace('Bearer ', '');
    const tampered = `${token.slice(0, -3)}abc`;
    const response = await request(app)
      .get('/api/testcases')
      .set('Authorization', `Bearer ${tampered}`);
    expect(response.status).toBe(401);
  });

  it('does not expose attachments that do not belong to the execution', async () => {
    const response = await request(app)
      .get(`/api/testexecutions/${fixtures.executions.failed.id}/attachments/999999/download`)
      .set('Authorization', lead);
    expect(response.status).toBe(404);
  });
});

describe('data integrity', () => {
  it('cascades deletes safely when a test case is removed', async () => {
    await request(app)
      .post('/api/testcases/bulk')
      .set('Authorization', lead)
      .send({ action: 'delete', ids: [fixtures.cases.api.id] });

    const executions = await query('SELECT COUNT(*)::int AS total FROM test_executions WHERE test_case_id = $1', [
      fixtures.cases.api.id,
    ]);
    expect(executions.rows[0].total).toBe(0);

    const defects = await query('SELECT COUNT(*)::int AS total FROM defects WHERE test_case_id = $1', [
      fixtures.cases.api.id,
    ]);
    expect(defects.rows[0].total).toBe(0);
  });

  it('keeps a unique email index that is case-insensitive', async () => {
    await expect(
      query(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ('Duplicate', 'LEAD@test.local', 'hash', 'tester')`
      )
    ).rejects.toMatchObject({ code: '23505' });
  });

  it('enforces foreign keys on project ownership', async () => {
    await expect(
      query(
        `INSERT INTO projects (name, description, version, status, created_by)
         VALUES ('Ghost project', '', '1.0.0', 'active', 999999)`
      )
    ).rejects.toMatchObject({ code: '23503' });
  });
});
