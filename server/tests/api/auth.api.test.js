const { buildTestApp, registerAndLogin, validUser } = require('../helpers/testApp');

describe('GET /api/health', () => {
  it('reports the API is up', async () => {
    const { api } = buildTestApp();
    const res = await api.get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
});

describe('POST /api/auth/register (SSS-1)', () => {
  it('201 — creates the account and returns user + token', async () => {
    const { api } = buildTestApp();
    const res = await api.post('/api/auth/register').send(validUser);

    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ name: validUser.name, email: validUser.email });
    expect(res.body.user).not.toHaveProperty('passwordHash');
  });

  it('409 — rejects a duplicate email with a clear message', async () => {
    const { api } = buildTestApp();
    await api.post('/api/auth/register').send(validUser);
    const res = await api.post('/api/auth/register').send(validUser);

    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/already exists/i);
  });

  it('422 — rejects a password shorter than 8 characters', async () => {
    const { api } = buildTestApp();
    const res = await api.post('/api/auth/register').send({ ...validUser, password: 'short' });

    expect(res.status).toBe(422);
    expect(res.body.error.details.password).toMatch(/at least 8/);
  });

  it('422 — reports every invalid field at once', async () => {
    const { api } = buildTestApp();
    const res = await api.post('/api/auth/register').send({ email: 'not-an-email' });

    expect(res.status).toBe(422);
    expect(Object.keys(res.body.error.details).sort()).toEqual(['email', 'name', 'password']);
  });

  it('400 — rejects malformed JSON', async () => {
    const { api } = buildTestApp();
    const res = await api
      .post('/api/auth/register')
      .set('Content-Type', 'application/json')
      .send('{"name": "oops"');

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/valid JSON/);
  });
});

describe('POST /api/auth/login (SSS-2)', () => {
  it('200 — valid credentials return a token', async () => {
    const { api } = buildTestApp();
    await api.post('/api/auth/register').send(validUser);

    const res = await api
      .post('/api/auth/login')
      .send({ email: validUser.email.toUpperCase(), password: validUser.password });

    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
  });

  it('401 — wrong password does not reveal which field was wrong', async () => {
    const { api } = buildTestApp();
    await api.post('/api/auth/register').send(validUser);

    const res = await api
      .post('/api/auth/login')
      .send({ email: validUser.email, password: 'wrong-password' });

    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Invalid email or password');
  });

  it('422 — missing fields', async () => {
    const { api } = buildTestApp();
    const res = await api.post('/api/auth/login').send({});
    expect(res.status).toBe(422);
  });
});

describe('GET /api/auth/me (protected route)', () => {
  it('200 — returns the current user with a valid token', async () => {
    const { api } = buildTestApp();
    const { auth } = await registerAndLogin(api);

    const res = await api.get('/api/auth/me').set(auth);
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(validUser.email);
  });

  it('401 — no token', async () => {
    const { api } = buildTestApp();
    const res = await api.get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('401 — invalid token', async () => {
    const { api } = buildTestApp();
    const res = await api.get('/api/auth/me').set('Authorization', 'Bearer not.a.jwt');
    expect(res.status).toBe(401);
  });
});

describe('Unknown routes', () => {
  it('404 — JSON error for routes that do not exist', async () => {
    const { api } = buildTestApp();
    const res = await api.get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error.message).toMatch(/not found/);
  });
});
