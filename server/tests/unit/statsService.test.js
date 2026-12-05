const { computeStats } = require('../../src/services/statsService');

const TODAY = '2026-11-16';
const at = (key, hour = 15) => new Date(`${key}T${String(hour).padStart(2, '0')}:00:00Z`);
const session = (key, minutes, courseId = 'c1', hour) => ({ startedAt: at(key, hour), minutes, courseId });
const courses = [
  { id: 'c1', name: 'Calculus', color: '#d9503f' },
  { id: 'c2', name: 'Biology', color: '#c47f00' },
];

const stats = (overrides) =>
  computeStats({ tasks: [], courses, sessions: [], today: TODAY, tzOffset: 0, days: 14, ...overrides });

describe('computeStats (SSS-10)', () => {
  it('returns one zero-filled entry per day in the window, oldest first', () => {
    const { daily, range } = stats({ days: 7 });
    expect(daily.map((d) => d.date)).toEqual([
      '2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13', '2026-11-14', '2026-11-15', '2026-11-16',
    ]);
    expect(daily.every((d) => d.minutes === 0 && d.tasksCompleted === 0)).toBe(true);
    expect(range).toEqual({ from: '2026-11-10', to: TODAY });
  });

  it('adds focus minutes and completions to the right local day', () => {
    const { daily } = stats({
      days: 7,
      // 02:00 UTC on the 16th is 9 PM on the 15th in New York
      sessions: [session('2026-11-16', 25, 'c1', 2), session('2026-11-16', 50)],
      tasks: [{ completed: true, completedAt: at('2026-11-14'), estimatedHours: 1, courseId: 'c1' }],
      tzOffset: 300,
    });
    const byDate = Object.fromEntries(daily.map((d) => [d.date, d]));
    expect(byDate['2026-11-15'].minutes).toBe(25);
    expect(byDate['2026-11-16'].minutes).toBe(50);
    expect(byDate['2026-11-14'].tasksCompleted).toBe(1);
  });

  it('compares this rolling week with the week before', () => {
    const { totals } = stats({
      sessions: [session('2026-11-16', 30), session('2026-11-10', 20), session('2026-11-09', 45), session('2026-11-01', 99)],
      tasks: [
        { completed: true, completedAt: at('2026-11-12'), estimatedHours: 1 },
        { completed: true, completedAt: at('2026-11-05'), estimatedHours: 1 },
        { completed: true, completedAt: at('2026-11-02'), estimatedHours: 1 },
      ],
    });
    expect(totals).toMatchObject({
      focusMinutesThisWeek: 50,
      focusMinutesLastWeek: 45,
      tasksCompletedThisWeek: 1,
      tasksCompletedLastWeek: 1,
      focusMinutesAllTime: 194,
    });
  });

  it('counts the streak of consecutive focus days ending today', () => {
    const sessions = ['2026-11-16', '2026-11-15', '2026-11-14', '2026-11-12'].map((d) => session(d, 25));
    expect(stats({ sessions }).totals.streakDays).toBe(3);
  });

  it('keeps yesterday\'s streak alive when nothing is logged yet today', () => {
    const sessions = ['2026-11-15', '2026-11-14'].map((d) => session(d, 25));
    expect(stats({ sessions }).totals.streakDays).toBe(2);
    expect(stats({ sessions: [session('2026-11-13', 25)] }).totals.streakDays).toBe(0);
  });

  it('summarises open work and progress per course', () => {
    const tasks = [
      { courseId: 'c1', completed: true, completedAt: at('2026-11-15'), estimatedHours: 2 },
      { courseId: 'c1', completed: false, estimatedHours: 3 },
      { courseId: 'c2', completed: false, estimatedHours: 1.5 },
    ];
    const result = stats({ tasks, sessions: [session('2026-11-16', 40, 'c1'), session('2026-11-16', 20, null)] });
    expect(result.totals).toMatchObject({ openTasks: 2, openHours: 4.5 });
    expect(result.courses).toEqual([
      { courseId: 'c1', name: 'Calculus', color: '#d9503f', tasksTotal: 2, tasksDone: 1, estimatedHours: 5, focusMinutes: 40 },
      { courseId: 'c2', name: 'Biology', color: '#c47f00', tasksTotal: 1, tasksDone: 0, estimatedHours: 1.5, focusMinutes: 0 },
    ]);
  });
});
