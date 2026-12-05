const { buildTestApp, registerAndLogin } = require('../helpers/testApp');

const todayKey = () => new Date().toISOString().slice(0, 10);

describe('Progress stats API (SSS-10)', () => {
  it('401 — requires a JWT', async () => {
    const { api } = buildTestApp();
    expect((await api.get('/api/stats').query({ today: todayKey() })).status).toBe(401);
  });

  it('422 — needs a valid today and a days value from 7 to 90', async () => {
    const { api } = buildTestApp();
    const { auth } = await registerAndLogin(api);
    const res = await api.get('/api/stats').set(auth).query({ today: 'nope', days: 3 });
    expect(res.status).toBe(422);
    expect(Object.keys(res.body.error.details).sort()).toEqual(['days', 'today']);
  });

  it('end to end: completed tasks and logged sessions show up in my stats only', async () => {
    const { api } = buildTestApp();
    const { auth } = await registerAndLogin(api);
    const course = (
      await api.post('/api/courses').set(auth).send({ name: 'Physics', color: '#1f7fc4', creditHours: 4 })
    ).body.course;
    const task = (
      await api.post('/api/tasks').set(auth).send({
        title: 'Lab 3',
        courseId: course.id,
        type: 'assignment',
        dueDate: new Date(Date.now() + 3 * 86_400_000).toISOString(),
        estimatedHours: 2,
      })
    ).body.task;
    await api.post('/api/sessions').set(auth).send({ taskId: task.id, minutes: 25 });
    await api.post('/api/sessions').set(auth).send({ minutes: 15 });
    await api.patch(`/api/tasks/${task.id}/complete`).set(auth).send({ completed: true });

    const res = await api.get('/api/stats').set(auth).query({ today: todayKey(), tzOffset: 0 });
    expect(res.status).toBe(200);
    const { stats } = res.body;
    expect(stats.daily).toHaveLength(14);
    expect(stats.daily.at(-1)).toMatchObject({ date: todayKey(), minutes: 40, tasksCompleted: 1 });
    expect(stats.totals).toMatchObject({ focusMinutesThisWeek: 40, tasksCompletedThisWeek: 1, streakDays: 1, openTasks: 0 });
    expect(stats.courses).toEqual([
      expect.objectContaining({ name: 'Physics', tasksDone: 1, tasksTotal: 1, focusMinutes: 25 }),
    ]);

    const other = await registerAndLogin(api, { email: 'other@student.edu' });
    const theirs = (await api.get('/api/stats').set(other.auth).query({ today: todayKey() })).body.stats;
    expect(theirs.totals.focusMinutesAllTime).toBe(0);
    expect(theirs.courses).toEqual([]);
  });
});
