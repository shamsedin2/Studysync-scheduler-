const { buildTestApp, registerAndLogin } = require('../helpers/testApp');

/**
 * Integration tests for SSS-5: tasks created through the API flow through the
 * service, the scheduling engine and the user's settings into /api/plan.
 */
const DAY_MS = 86_400_000;
const todayKey = () => new Date().toISOString().slice(0, 10);
/** 11 PM UTC, `days` from today — always "afternoon or later" so the due day counts. */
const dueInDays = (days) => {
  const d = new Date(Date.now() + days * DAY_MS);
  d.setUTCHours(23, 0, 0, 0);
  return d.toISOString();
};

async function setup() {
  const ctx = buildTestApp();
  const session = await registerAndLogin(ctx.api);
  const { body } = await ctx.api
    .post('/api/courses')
    .set(session.auth)
    .send({ name: 'Calculus II', color: '#d9503f', creditHours: 4 });
  const addTask = (overrides) =>
    ctx.api
      .post('/api/tasks')
      .set(session.auth)
      .send({
        title: 'Problem set',
        courseId: body.course.id,
        type: 'assignment',
        dueDate: dueInDays(3),
        estimatedHours: 4,
        ...overrides,
      });
  const getPlan = (query = {}) =>
    ctx.api.get('/api/plan').set(session.auth).query({ today: todayKey(), tzOffset: 0, ...query });
  return { ...ctx, ...session, course: body.course, addTask, getPlan };
}

describe('Study plan API (SSS-5)', () => {
  it('401 — requires a JWT', async () => {
    const { api } = buildTestApp();
    expect((await api.get('/api/plan').query({ today: todayKey() })).status).toBe(401);
  });

  it('422 — validates today, tzOffset, days and strategy', async () => {
    const { getPlan } = await setup();
    const res = await getPlan({ today: '2026-13-45', tzOffset: 'x', days: 0, strategy: 'random' });
    expect(res.status).toBe(422);
    expect(Object.keys(res.body.error.details).sort()).toEqual(['days', 'strategy', 'today', 'tzOffset']);
  });

  it('plans open tasks into daily blocks using the default balanced strategy and 4 h/day', async () => {
    const { addTask, getPlan } = await setup();
    await addTask({ title: 'Problem set', estimatedHours: 4, dueDate: dueInDays(3) });

    const res = await getPlan({ days: 7 });
    expect(res.status).toBe(200);
    const { plan } = res.body;
    expect(plan.strategy).toBe('balanced');
    expect(plan.hoursPerDay).toBe(4);
    expect(plan.days).toHaveLength(7);
    expect(plan.days[0].date).toBe(todayKey());
    // 4 h spread over 4 days (today → due day) = 1 h per day
    expect(plan.days.slice(0, 4).map((d) => d.plannedHours)).toEqual([1, 1, 1, 1]);
    expect(plan.days[0].blocks[0]).toMatchObject({ title: 'Problem set', hours: 1 });
    expect(plan.totals.plannedHours).toBe(4);
  });

  it('leaves completed and deleted tasks out of the plan', async () => {
    const { api, auth, addTask, getPlan } = await setup();
    const done = (await addTask({ title: 'Done' })).body.task;
    const gone = (await addTask({ title: 'Gone' })).body.task;
    await addTask({ title: 'Keep' });
    await api.patch(`/api/tasks/${done.id}/complete`).set(auth).send({ completed: true });
    await api.delete(`/api/tasks/${gone.id}`).set(auth);

    const titles = (await getPlan()).body.plan.days.flatMap((d) => d.blocks.map((b) => b.title));
    expect(new Set(titles)).toEqual(new Set(['Keep']));
  });

  it("uses the student's saved hours-per-day and strategy (PATCH /api/auth/me)", async () => {
    const { api, auth, addTask, getPlan } = await setup();
    await addTask({ title: 'Big project', estimatedHours: 6, dueDate: dueInDays(5) });

    const settings = await api
      .patch('/api/auth/me')
      .set(auth)
      .send({ availableHoursPerDay: 2, planStrategy: 'deadline' });
    expect(settings.status).toBe(200);
    expect(settings.body.user).toMatchObject({ availableHoursPerDay: 2, planStrategy: 'deadline' });

    const { plan } = (await getPlan()).body;
    expect(plan).toMatchObject({ strategy: 'deadline', hoursPerDay: 2 });
    // Deadline-first fills each day to the 2 h limit
    expect(plan.days.slice(0, 3).map((d) => d.plannedHours)).toEqual([2, 2, 2]);
  });

  it('lets a query parameter override the saved strategy', async () => {
    const { getPlan } = await setup();
    expect((await getPlan({ strategy: 'priority' })).body.plan.strategy).toBe('priority');
  });

  it('warns when a task cannot fit before its deadline', async () => {
    const { addTask, getPlan } = await setup();
    await addTask({ title: 'Thesis draft', estimatedHours: 40, dueDate: dueInDays(1) });
    const { warnings } = (await getPlan()).body.plan;
    expect(warnings).toEqual([
      expect.objectContaining({ title: 'Thesis draft', kind: 'not-enough-time', shortfallHours: 32 }),
    ]);
  });

  it('only plans the signed-in user\'s tasks', async () => {
    const { api, addTask } = await setup();
    await addTask({ title: 'Mine' });
    const other = await registerAndLogin(api, { email: 'other@student.edu' });
    const res = await api.get('/api/plan').set(other.auth).query({ today: todayKey() });
    expect(res.body.plan.totals.remainingHours).toBe(0);
  });

  it('lists the available strategies', async () => {
    const { api, auth } = await setup();
    const res = await api.get('/api/plan/strategies').set(auth);
    expect(res.body.strategies.map((s) => s.id)).toEqual(['deadline', 'priority', 'balanced']);
  });
});

describe('Profile settings API (PATCH /api/auth/me)', () => {
  it('422 — rejects out-of-range hours and unknown strategies', async () => {
    const { api, auth } = await setup();
    const res = await api.patch('/api/auth/me').set(auth).send({ availableHoursPerDay: 30, planStrategy: 'x' });
    expect(res.status).toBe(422);
    expect(res.body.error.details).toHaveProperty('availableHoursPerDay');
    expect(res.body.error.details).toHaveProperty('planStrategy');
  });

  it('400 — needs at least one field', async () => {
    const { api, auth } = await setup();
    expect((await api.patch('/api/auth/me').set(auth).send({})).status).toBe(400);
  });

  it('cannot change email or password hash (mass assignment)', async () => {
    const { api, auth, user } = await setup();
    const res = await api
      .patch('/api/auth/me')
      .set(auth)
      .send({ name: 'Sam S.', email: 'hacker@evil.com', passwordHash: 'x' });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ name: 'Sam S.', email: user.email });
    expect(res.body.user).not.toHaveProperty('passwordHash');
  });
});
