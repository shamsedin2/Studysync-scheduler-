const { buildTestApp, registerAndLogin } = require('../helpers/testApp');

const inDays = (days) => new Date(Date.now() + days * 86_400_000).toISOString();

async function setup() {
  const ctx = buildTestApp();
  const session = await registerAndLogin(ctx.api);
  const { body } = await ctx.api
    .post('/api/courses')
    .set(session.auth)
    .send({ name: 'Data Structures', color: '#0ea5e9', creditHours: 4 });
  return { ...ctx, ...session, course: body.course };
}

const taskFor = (course, overrides = {}) => ({
  title: 'Binary trees problem set',
  courseId: course.id,
  type: 'assignment',
  dueDate: inDays(3),
  priority: 'high',
  estimatedHours: 4,
  ...overrides,
});

describe('Tasks API (SSS-4)', () => {
  it('401 — requires a JWT', async () => {
    const { api } = buildTestApp();
    expect((await api.get('/api/tasks')).status).toBe(401);
  });

  it('creates a task with title, course, type, due date, priority and hours', async () => {
    const { api, auth, course } = await setup();
    const res = await api.post('/api/tasks').set(auth).send(taskFor(course));

    expect(res.status).toBe(201);
    expect(res.body.task).toMatchObject({
      title: 'Binary trees problem set',
      courseId: course.id,
      type: 'assignment',
      priority: 'high',
      estimatedHours: 4,
      completed: false,
    });
  });

  it('defaults priority to medium', async () => {
    const { api, auth, course } = await setup();
    const { priority: _omit, ...withoutPriority } = taskFor(course);
    const res = await api.post('/api/tasks').set(auth).send(withoutPriority);
    expect(res.body.task.priority).toBe('medium');
  });

  it('lists tasks in due-date order, ties broken by priority', async () => {
    const { api, auth, course } = await setup();
    const sameDay = inDays(2);
    await api.post('/api/tasks').set(auth).send(taskFor(course, { title: 'Later', dueDate: inDays(9) }));
    await api.post('/api/tasks').set(auth).send(taskFor(course, { title: 'Low', dueDate: sameDay, priority: 'low' }));
    await api.post('/api/tasks').set(auth).send(taskFor(course, { title: 'High', dueDate: sameDay, priority: 'high' }));
    await api.post('/api/tasks').set(auth).send(taskFor(course, { title: 'Soonest', dueDate: inDays(1) }));

    const res = await api.get('/api/tasks').set(auth);
    expect(res.body.tasks.map((t) => t.title)).toEqual(['Soonest', 'High', 'Low', 'Later']);
  });

  it('filters by course and by status', async () => {
    const { api, auth, course } = await setup();
    const { body: other } = await api
      .post('/api/courses')
      .set(auth)
      .send({ name: 'Ethics', color: '#f97316', creditHours: 3 });

    const { body: a } = await api.post('/api/tasks').set(auth).send(taskFor(course, { title: 'A' }));
    await api.post('/api/tasks').set(auth).send(taskFor(other.course, { title: 'B' }));
    await api.patch(`/api/tasks/${a.task.id}/complete`).set(auth).send({ completed: true });

    const byCourse = await api.get(`/api/tasks?courseId=${other.course.id}`).set(auth);
    expect(byCourse.body.tasks.map((t) => t.title)).toEqual(['B']);

    const open = await api.get('/api/tasks?status=open').set(auth);
    expect(open.body.tasks.map((t) => t.title)).toEqual(['B']);

    const done = await api.get('/api/tasks?status=completed').set(auth);
    expect(done.body.tasks.map((t) => t.title)).toEqual(['A']);
  });

  it('marks a task complete and back to open', async () => {
    const { api, auth, course } = await setup();
    const { body } = await api.post('/api/tasks').set(auth).send(taskFor(course));
    const url = `/api/tasks/${body.task.id}/complete`;

    const done = await api.patch(url).set(auth).send({ completed: true });
    expect(done.body.task.completed).toBe(true);
    expect(done.body.task.completedAt).not.toBeNull();

    const reopened = await api.patch(url).set(auth).send({ completed: false });
    expect(reopened.body.task.completed).toBe(false);
    expect(reopened.body.task.completedAt).toBeNull();
  });

  it('edits and deletes a task', async () => {
    const { api, auth, course } = await setup();
    const { body } = await api.post('/api/tasks').set(auth).send(taskFor(course));

    const edited = await api
      .patch(`/api/tasks/${body.task.id}`)
      .set(auth)
      .send({ title: 'Heaps problem set', estimatedHours: 6 });
    expect(edited.body.task).toMatchObject({ title: 'Heaps problem set', estimatedHours: 6 });

    expect((await api.delete(`/api/tasks/${body.task.id}`).set(auth)).status).toBe(204);
    expect((await api.get(`/api/tasks/${body.task.id}`).set(auth)).status).toBe(404);
  });

  it('deleting a course also removes its tasks (Observer cascade)', async () => {
    const { api, auth, course } = await setup();
    await api.post('/api/tasks').set(auth).send(taskFor(course));
    await api.post('/api/tasks').set(auth).send(taskFor(course, { title: 'Second' }));

    await api.delete(`/api/courses/${course.id}`).set(auth);
    const res = await api.get('/api/tasks').set(auth);
    expect(res.body.tasks).toHaveLength(0);
  });

  it("422 — cannot attach a task to someone else's course", async () => {
    const { api, course } = await setup();
    const intruder = await registerAndLogin(api, { email: 'intruder@student.edu' });

    const res = await api.post('/api/tasks').set(intruder.auth).send(taskFor(course));
    expect(res.status).toBe(422);
    expect(res.body.error.details.courseId).toBeDefined();
  });

  it("404 — cannot see or change another user's task", async () => {
    const { api, auth, course } = await setup();
    const { body } = await api.post('/api/tasks').set(auth).send(taskFor(course));
    const intruder = await registerAndLogin(api, { email: 'intruder@student.edu' });

    expect((await api.get(`/api/tasks/${body.task.id}`).set(intruder.auth)).status).toBe(404);
    expect((await api.get('/api/tasks').set(intruder.auth)).body.tasks).toHaveLength(0);
    const complete = await api
      .patch(`/api/tasks/${body.task.id}/complete`)
      .set(intruder.auth)
      .send({ completed: true });
    expect(complete.status).toBe(404);
  });

  it('422 — validates required fields before saving', async () => {
    const { api, auth } = await setup();
    const res = await api.post('/api/tasks').set(auth).send({ type: 'party', estimatedHours: 0 });

    expect(res.status).toBe(422);
    expect(Object.keys(res.body.error.details).sort()).toEqual(
      ['courseId', 'dueDate', 'estimatedHours', 'title', 'type'].sort()
    );
  });

  it('422 — rejects invalid list filters and completion values', async () => {
    const { api, auth, course } = await setup();
    expect((await api.get('/api/tasks?status=maybe').set(auth)).status).toBe(422);

    const { body } = await api.post('/api/tasks').set(auth).send(taskFor(course));
    const res = await api
      .patch(`/api/tasks/${body.task.id}/complete`)
      .set(auth)
      .send({ completed: 'yes' });
    expect(res.status).toBe(422);
  });
});
