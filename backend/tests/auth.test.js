const request = require('supertest');
const app = require('../src/app');
const { closePool } = require('../src/config/db');
const { seedDatabase, authHeader, PASSWORD } = require('./helpers/fixtures');

let fixtures;

beforeAll(async () => {
  fixtures = await seedDatabase();
});

afterAll(async () => {
  await closePool();
});

describe('authentication', () => {
  it('registers a tester and never honours a client-supplied role', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'Nina Newbie',
      email: 'Nina@test.local',
      password: 'Nina@12345',
    });

    expect(response.status).toBe(201);
    expect(response.body.data.user).toMatchObject({
      name: 'Nina Newbie',
      email: 'nina@test.local',
      role: 'tester',
      is_active: true,
    });
    expect(response.body.data.token).toEqual(expect.any(String));
    expect(response.body.data.user).not.toHaveProperty('password_hash');
  });

  it('rejects a registration payload that tries to choose a role', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'Eve Escalate',
      email: 'eve@test.local',
      password: 'Eve@12345',
      role: 'admin',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects weak passwords with field-level details', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'Weak Wanda',
      email: 'wanda@test.local',
      password: 'password',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.details.some((item) => item.path === 'password')).toBe(true);
  });

  it('returns 409 for a duplicate email, regardless of case', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'Another Leah',
      email: 'LEAD@test.local',
      password: 'Lead@12345',
    });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('CONFLICT');
  });

  it('logs a user in and returns a working token', async () => {
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'tester1@test.local', password: PASSWORD });

    expect(login.status).toBe(200);
    expect(login.body.data.user.role).toBe('tester');

    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${login.body.data.token}`);

    expect(me.status).toBe(200);
    expect(me.body.data.email).toBe('tester1@test.local');
  });

  it('rejects a wrong password', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: 'tester1@test.local', password: 'Wrong@12345' });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects sign-in for a deactivated account', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: 'inactive@test.local', password: PASSWORD });

    expect(response.status).toBe(403);
  });

  it('requires authentication on /me', async () => {
    const anonymous = await request(app).get('/api/auth/me');
    expect(anonymous.status).toBe(401);

    const malformed = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer not-a-real-token');
    expect(malformed.status).toBe(401);
  });

  it('rejects requests from users who were deactivated after login', async () => {
    const { query } = require('../src/config/db');
    await query('UPDATE users SET is_active = FALSE WHERE id = $1', [fixtures.users.tester1.id]);

    const response = await request(app)
      .get('/api/auth/me')
      .set('Authorization', authHeader(fixtures.users.tester1));
    expect(response.status).toBe(401);

    await query('UPDATE users SET is_active = TRUE WHERE id = $1', [fixtures.users.tester1.id]);
  });
});
