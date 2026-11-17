const { buildTestApp, registerAndLogin } = require('../helpers/testApp');

const algebra = { name: 'Linear Algebra', color: '#4F46E5', creditHours: 3 };

async function setup() {
  const ctx = buildTestApp();
  const session = await registerAndLogin(ctx.api);
  return { ...ctx, ...session };
}

describe('Courses API (SSS-3)', () => {
  it('401 — every course route requires a JWT', async () => {
    const { api } = buildTestApp();
    expect((await api.get('/api/courses')).status).toBe(401);
    expect((await api.post('/api/courses').send(algebra)).status).toBe(401);
  });

  it('creates a course with name, color and credit hours', async () => {
    const { api, auth } = await setup();
    const res = await api.post('/api/courses').set(auth).send(algebra);

    expect(res.status).toBe(201);
    expect(res.body.course).toMatchObject({
      name: 'Linear Algebra',
      color: '#4f46e5', // normalised to lowercase
      creditHours: 3,
    });
    expect(res.body.course.id).toMatch(/^[0-9a-f]{24}$/);
  });

  it('lists only my courses, sorted by name', async () => {
    const { api, auth } = await setup();
    await api.post('/api/courses').set(auth).send({ ...algebra, name: 'Physics' });
    await api.post('/api/courses').set(auth).send(algebra);

    const other = await registerAndLogin(api, { email: 'other@student.edu' });
    await api.post('/api/courses').set(other.auth).send({ ...algebra, name: 'Art History' });

    const res = await api.get('/api/courses').set(auth);
    expect(res.status).toBe(200);
    expect(res.body.courses.map((c) => c.name)).toEqual(['Linear Algebra', 'Physics']);
  });

  it('updates a course', async () => {
    const { api, auth } = await setup();
    const { body } = await api.post('/api/courses').set(auth).send(algebra);

    const res = await api
      .patch(`/api/courses/${body.course.id}`)
      .set(auth)
      .send({ name: 'Linear Algebra II', creditHours: 4 });

    expect(res.status).toBe(200);
    expect(res.body.course).toMatchObject({ name: 'Linear Algebra II', creditHours: 4 });
  });

  it('deletes a course (soft delete) so it no longer appears', async () => {
    const { api, auth, repositories } = await setup();
    const { body } = await api.post('/api/courses').set(auth).send(algebra);

    const del = await api.delete(`/api/courses/${body.course.id}`).set(auth);
    expect(del.status).toBe(204);

    const list = await api.get('/api/courses').set(auth);
    expect(list.body.courses).toHaveLength(0);

    // Still in storage, just marked deleted (recoverable)
    const stored = await repositories.courseRepository.findById(body.course.id);
    expect(stored.deletedAt).toBeInstanceOf(Date);
  });

  it("404 — cannot read, edit or delete another user's course", async () => {
    const { api, auth } = await setup();
    const { body } = await api.post('/api/courses').set(auth).send(algebra);
    const intruder = await registerAndLogin(api, { email: 'intruder@student.edu' });

    const url = `/api/courses/${body.course.id}`;
    expect((await api.get(url).set(intruder.auth)).status).toBe(404);
    expect((await api.patch(url).set(intruder.auth).send({ name: 'Hacked' })).status).toBe(404);
    expect((await api.delete(url).set(intruder.auth)).status).toBe(404);
  });

  it('409 — rejects a duplicate course name (case-insensitive)', async () => {
    const { api, auth } = await setup();
    await api.post('/api/courses').set(auth).send(algebra);
    const res = await api
      .post('/api/courses')
      .set(auth)
      .send({ ...algebra, name: 'linear algebra' });

    expect(res.status).toBe(409);
  });

  it('422 — validates name, color and credit hours', async () => {
    const { api, auth } = await setup();
    const res = await api
      .post('/api/courses')
      .set(auth)
      .send({ name: '', color: 'blue', creditHours: 99 });

    expect(res.status).toBe(422);
    expect(Object.keys(res.body.error.details).sort()).toEqual(['color', 'creditHours', 'name']);
  });

  it('422 — malformed course id', async () => {
    const { api, auth } = await setup();
    const res = await api.get('/api/courses/not-an-id').set(auth);
    expect(res.status).toBe(422);
  });

  it('400 — PATCH with no editable fields', async () => {
    const { api, auth } = await setup();
    const { body } = await api.post('/api/courses').set(auth).send(algebra);
    const res = await api
      .patch(`/api/courses/${body.course.id}`)
      .set(auth)
      .send({ userId: 'someone-else' });

    expect(res.status).toBe(400);
  });
});

describe('Course ordering (Sprint 3 fix)', () => {
  it('sorts course names alphabetically regardless of case', async () => {
    const { api } = buildTestApp();
    const { auth } = await registerAndLogin(api);
    for (const name of ['physics', 'Biology', 'algebra', 'Chemistry']) {
      await api.post('/api/courses').set(auth).send({ name, color: '#4f63d8', creditHours: 3 });
    }
    const res = await api.get('/api/courses').set(auth);
    expect(res.body.courses.map((c) => c.name)).toEqual(['algebra', 'Biology', 'Chemistry', 'physics']);
  });
});
