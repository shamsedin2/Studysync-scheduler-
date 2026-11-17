const { buildTestApp, registerAndLogin } = require('../helpers/testApp');

const DAY_MS = 86_400_000;
const todayKey = () => new Date().toISOString().slice(0, 10);
const dueInDays = (days) => {
  const d = new Date(Date.now() + days * DAY_MS);
  d.setUTCHours(23, 0, 0, 0);
  return d.toISOString();
};

async function setup() {
  const ctx = buildTestApp();
  const session = await registerAndLogin(ctx.api);
  const course = (
    await ctx.api.post('/api/courses').set(session.auth).send({ name: 'Biology', color: '#c47f00', creditHours: 3 })
  ).body.course;
  const task = (
    await ctx.api.post('/api/tasks').set(session.auth).send({
      title: 'Lab report',
      courseId: course.id,
      type: 'assignment',
      dueDate: dueInDays(4),
      estimatedHours: 2,
    })
  ).body.task;
  const logSession = (body) => ctx.api.post('/api/sessions').set(session.auth).send(body);
  return { ...ctx, ...session, course, task, logSession };
}

describe('Focus sessions API (SSS-8)', () => {
  it('401 — requires a JWT', async () => {
    const { api } = buildTestApp();
    expect((await api.post('/api/sessions').send({ minutes: 25 })).status).toBe(401);
  });

  it('logs a session against a task and copies its course', async () => {
    const { logSession, task, course } = await setup();
    const res = await logSession({ taskId: task.id, minutes: 25 });

    expect(res.status).toBe(201);
    expect(res.body.session).toMatchObject({ taskId: task.id, courseId: course.id, minutes: 25 });
    // Defaults startedAt to "minutes ago"
    const startedAgo = Date.now() - new Date(res.body.session.startedAt).getTime();
    expect(startedAgo).toBeGreaterThanOrEqual(25 * 60_000 - 1000);
  });

  it('logs general study with no task', async () => {
    const { logSession } = await setup();
    const res = await logSession({ minutes: 50 });
    expect(res.status).toBe(201);
    expect(res.body.session).toMatchObject({ taskId: null, courseId: null, minutes: 50 });
  });

  it('422 — validates minutes, task id and start time', async () => {
    const { logSession } = await setup();
    const res = await logSession({ minutes: 0, taskId: 'not-an-id', startedAt: 'yesterday' });
    expect(res.status).toBe(422);
    expect(Object.keys(res.body.error.details).sort()).toEqual(['minutes', 'startedAt', 'taskId']);
    expect((await logSession({ minutes: 241 })).status).toBe(422);
    expect((await logSession({ minutes: 12.5 })).status).toBe(422);
  });

  it('422 — rejects sessions that start in the future', async () => {
    const { logSession } = await setup();
    const res = await logSession({ minutes: 25, startedAt: new Date(Date.now() + DAY_MS).toISOString() });
    expect(res.status).toBe(422);
    expect(res.body.error.details.startedAt).toMatch(/future/);
  });

  it("422 — cannot log time on someone else's or a deleted task", async () => {
    const { api, auth, task, logSession } = await setup();
    const other = await registerAndLogin(api, { email: 'other@student.edu' });
    const res = await api.post('/api/sessions').set(other.auth).send({ taskId: task.id, minutes: 25 });
    expect(res.status).toBe(422);

    await api.delete(`/api/tasks/${task.id}`).set(auth);
    expect((await logSession({ taskId: task.id, minutes: 25 })).status).toBe(422);
  });

  it('lists my sessions newest first, filtered by date range and task', async () => {
    const { api, auth, task, logSession } = await setup();
    const hoursAgo = (h) => new Date(Date.now() - h * 3_600_000).toISOString();
    await logSession({ taskId: task.id, minutes: 25, startedAt: hoursAgo(50) });
    await logSession({ taskId: task.id, minutes: 30, startedAt: hoursAgo(2) });
    await logSession({ minutes: 45, startedAt: hoursAgo(1) });

    const all = (await api.get('/api/sessions').set(auth)).body.sessions;
    expect(all.map((s) => s.minutes)).toEqual([45, 30, 25]);

    const recent = (await api.get('/api/sessions').set(auth).query({ from: hoursAgo(24) })).body.sessions;
    expect(recent.map((s) => s.minutes)).toEqual([45, 30]);

    const forTask = (await api.get('/api/sessions').set(auth).query({ taskId: task.id })).body.sessions;
    expect(forTask.map((s) => s.minutes)).toEqual([30, 25]);
  });

  it('never returns another user\'s sessions', async () => {
    const { api, logSession } = await setup();
    await logSession({ minutes: 25 });
    const other = await registerAndLogin(api, { email: 'other@student.edu' });
    expect((await api.get('/api/sessions').set(other.auth)).body.sessions).toEqual([]);
  });
});

describe('Focus sessions → study plan integration (SSS-8 + SSS-5)', () => {
  it('logged focus time is subtracted from what the plan still schedules', async () => {
    const { api, auth, task, logSession } = await setup();
    const planHours = async () =>
      (await api.get('/api/plan').set(auth).query({ today: todayKey(), tzOffset: 0 })).body.plan.totals
        .remainingHours;

    expect(await planHours()).toBe(2);
    await logSession({ taskId: task.id, minutes: 50 });
    expect(await planHours()).toBe(1.5); // 120 − 50 = 70 min → rounds up to 1.5 h
    await logSession({ taskId: task.id, minutes: 70 });
    expect(await planHours()).toBe(0);
  });
});
