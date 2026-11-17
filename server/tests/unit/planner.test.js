const { generatePlan, prepareTask } = require('../../src/services/scheduling/planner');
const { STRATEGIES, getStrategy, describeStrategies } = require('../../src/services/scheduling/strategies');

/*
 * All tests plan from Monday 2026-11-16 in UTC (tzOffset 0) unless stated,
 * with "now" fixed at 08:00 that morning so results never depend on the clock.
 */
const TODAY = '2026-11-16';
const NOW = new Date('2026-11-16T08:00:00Z');

let nextId = 1;
const task = (overrides = {}) => ({
  id: `t${nextId++}`,
  title: 'Task',
  courseId: 'c1',
  type: 'assignment',
  priority: 'medium',
  estimatedHours: 2,
  dueDate: '2026-11-19T23:59:00Z', // Thursday night
  ...overrides,
});

const plan = (tasks, options = {}) =>
  generatePlan({ tasks, today: TODAY, now: NOW, days: 7, hoursPerDay: 4, ...options });

/** { 'YYYY-MM-DD': { title: hours } } — compact view for assertions. */
const hoursByDay = (result) =>
  Object.fromEntries(
    result.days.map((d) => [d.date, Object.fromEntries(d.blocks.map((b) => [b.title, b.hours]))])
  );

describe('prepareTask', () => {
  it('subtracts logged focus minutes and rounds up to the next half hour', () => {
    const t = task({ estimatedHours: 3 });
    expect(prepareTask(t, { loggedMinutesByTask: {}, today: TODAY, tzOffset: 0 }).remainingUnits).toBe(6);
    // 3 h − 70 min = 110 min → rounds up to 2 h = 4 units
    expect(
      prepareTask(t, { loggedMinutesByTask: { [t.id]: 70 }, today: TODAY, tzOffset: 0 }).remainingUnits
    ).toBe(4);
  });

  it('allows study on the due day only when the task is due in the afternoon or later', () => {
    const ctx = { loggedMinutesByTask: {}, today: TODAY, tzOffset: 0 };
    expect(prepareTask(task({ dueDate: '2026-11-19T23:59:00Z' }), ctx).lastDay).toBe(3);
    expect(prepareTask(task({ dueDate: '2026-11-19T09:00:00Z' }), ctx).lastDay).toBe(2);
  });

  it("uses the student's time zone to decide which day a deadline falls on", () => {
    // 03:00 UTC Friday is 10:00 PM Thursday in New York (UTC−5 → offset 300)
    const t = task({ dueDate: '2026-11-20T03:00:00Z' });
    expect(prepareTask(t, { loggedMinutesByTask: {}, today: TODAY, tzOffset: 300 }).lastDay).toBe(3);
    expect(prepareTask(t, { loggedMinutesByTask: {}, today: TODAY, tzOffset: 0 }).lastDay).toBe(3); // Fri 03:00 → Thu
  });

  it('marks a task as behind when no study day is left before its deadline', () => {
    const ctx = { loggedMinutesByTask: {}, today: TODAY, tzOffset: 0 };
    expect(prepareTask(task({ dueDate: '2026-11-15T23:59:00Z' }), ctx).behind).toBe(true); // yesterday
    expect(prepareTask(task({ dueDate: '2026-11-16T10:00:00Z' }), ctx).behind).toBe(true); // this morning
    expect(prepareTask(task({ dueDate: '2026-11-16T20:00:00Z' }), ctx).behind).toBe(false); // tonight
  });
});

describe('generatePlan', () => {
  it('returns one entry per day with capacity, planned hours and dates', () => {
    const result = plan([], { days: 3 });
    expect(result.days.map((d) => d.date)).toEqual(['2026-11-16', '2026-11-17', '2026-11-18']);
    expect(result.days[0]).toMatchObject({ capacityHours: 4, plannedHours: 0, blocks: [] });
    expect(result.totals).toEqual({ remainingHours: 0, plannedHours: 0 });
  });

  it('never plans more than the daily capacity', () => {
    const tasks = [task({ estimatedHours: 10 }), task({ estimatedHours: 10 })];
    const result = plan(tasks, { hoursPerDay: 3 });
    for (const day of result.days) expect(day.plannedHours).toBeLessThanOrEqual(3);
  });

  it('never plans a task after its last study day', () => {
    const t = task({ title: 'Essay', dueDate: '2026-11-17T23:59:00Z', estimatedHours: 1 });
    const result = plan([t]);
    const daysWithEssay = result.days.filter((d) => d.blocks.some((b) => b.title === 'Essay'));
    expect(daysWithEssay.map((d) => d.date).every((date) => date <= '2026-11-17')).toBe(true);
  });

  it('schedules overdue ("behind") work first, whatever the strategy', () => {
    const late = task({ title: 'Late', priority: 'low', dueDate: '2026-11-14T23:59:00Z', estimatedHours: 1 });
    const urgent = task({ title: 'Urgent', priority: 'high', estimatedHours: 1 });
    for (const strategy of Object.keys(STRATEGIES)) {
      const firstBlock = plan([urgent, late], { strategy }).days[0].blocks[0];
      expect(firstBlock.title).toBe('Late');
    }
  });

  it('warns about overdue tasks and work that cannot fit before its deadline', () => {
    const overdue = task({ title: 'Overdue', dueDate: '2026-11-15T23:59:00Z', estimatedHours: 1 });
    const tooBig = task({ title: 'Too big', dueDate: '2026-11-17T23:59:00Z', estimatedHours: 12 });
    const result = plan([overdue, tooBig], { hoursPerDay: 4 });

    expect(result.warnings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ title: 'Overdue', kind: 'overdue' }),
        // 2 days × 4 h, minus the 1 h overdue task taken first = 7 h → 5 h short
        expect.objectContaining({ title: 'Too big', kind: 'not-enough-time', shortfallHours: 5 }),
      ])
    );
  });

  it('does not judge tasks whose deadline is beyond the planning window', () => {
    const far = task({ dueDate: '2026-12-20T23:59:00Z', estimatedHours: 100 });
    expect(plan([far]).warnings).toEqual([]);
  });

  it('skips tasks that are already fully covered by logged focus time', () => {
    const t = task({ estimatedHours: 1 });
    const result = plan([t], { loggedMinutesByTask: { [t.id]: 60 } });
    expect(result.totals.remainingHours).toBe(0);
    expect(result.days.every((d) => d.blocks.length === 0)).toBe(true);
  });

  it('reports totals that add up', () => {
    const result = plan([task({ estimatedHours: 2.5 }), task({ estimatedHours: 1 })]);
    const sum = result.days.reduce((s, d) => s + d.plannedHours, 0);
    expect(result.totals).toEqual({ remainingHours: 3.5, plannedHours: sum });
    expect(sum).toBe(3.5);
  });

  it('falls back to the balanced strategy for an unknown id', () => {
    expect(plan([], { strategy: 'nope' }).strategy).toBe('balanced');
  });
});

describe('planning strategies (Strategy pattern)', () => {
  // Two tasks competing for one 2-hour day before both are due Wednesday night
  const essay = () => task({ title: 'Essay', priority: 'low', estimatedHours: 2, dueDate: '2026-11-17T23:59:00Z' });
  const exam = () => task({ title: 'Exam prep', priority: 'high', estimatedHours: 2, dueDate: '2026-11-18T23:59:00Z' });

  it('deadline: finishes the soonest-due task first', () => {
    const today = hoursByDay(plan([essay(), exam()], { strategy: 'deadline', hoursPerDay: 2 }))['2026-11-16'];
    expect(today).toEqual({ Essay: 2 });
  });

  it('priority: gives high-priority work the hours first', () => {
    const today = hoursByDay(plan([essay(), exam()], { strategy: 'priority', hoursPerDay: 2 }))['2026-11-16'];
    expect(today).toEqual({ 'Exam prep': 2 });
  });

  it('balanced: spreads a task evenly over the days left', () => {
    const big = task({ title: 'Project', estimatedHours: 6, dueDate: '2026-11-18T23:59:00Z' }); // Mon–Wed
    const days = hoursByDay(plan([big], { strategy: 'balanced', hoursPerDay: 8 }));
    expect(days['2026-11-16']).toEqual({ Project: 2 });
    expect(days['2026-11-17']).toEqual({ Project: 2 });
    expect(days['2026-11-18']).toEqual({ Project: 2 });
  });

  it('deadline: front-loads the same task instead of spreading it', () => {
    const big = task({ title: 'Project', estimatedHours: 6, dueDate: '2026-11-18T23:59:00Z' });
    const days = hoursByDay(plan([big], { strategy: 'deadline', hoursPerDay: 8 }));
    expect(days['2026-11-16']).toEqual({ Project: 6 });
  });

  it('every strategy exposes the same interface', () => {
    for (const strategy of Object.values(STRATEGIES)) {
      expect(typeof strategy.order).toBe('function');
      expect(typeof strategy.dailyCapUnits).toBe('function');
      expect(strategy.label).toEqual(expect.any(String));
    }
    expect(getStrategy('priority')).toBe(STRATEGIES.priority);
    expect(describeStrategies().map((s) => s.id)).toEqual(['deadline', 'priority', 'balanced']);
  });
});
