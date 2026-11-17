import { describe, expect, it } from 'vitest';
import { buildWeek, planDaysFor, weekSummary } from './calendar';

const monday = new Date(2026, 10, 16); // Mon Nov 16 2026, local
const wednesdayNoon = new Date(2026, 10, 18, 12);
const local = (day, hour = 23, minute = 59) => new Date(2026, 10, day, hour, minute).toISOString();

const plan = {
  hoursPerDay: 4,
  days: [
    {
      date: '2026-11-18',
      capacityHours: 4,
      plannedHours: 3,
      blocks: [{ taskId: 'a', title: 'Essay', hours: 3 }],
    },
    {
      date: '2026-11-19',
      capacityHours: 4,
      plannedHours: 1,
      blocks: [{ taskId: 'b', title: 'Lab', hours: 1 }],
    },
  ],
};

describe('weekly calendar helpers (SSS-6)', () => {
  it('builds seven days starting Monday, flagging today and past days', () => {
    const week = buildWeek({ weekStart: monday, plan, today: wednesdayNoon });
    expect(week.map((d) => d.key)).toEqual([
      '2026-11-16',
      '2026-11-17',
      '2026-11-18',
      '2026-11-19',
      '2026-11-20',
      '2026-11-21',
      '2026-11-22',
    ]);
    expect(week.filter((d) => d.isToday).map((d) => d.key)).toEqual(['2026-11-18']);
    expect(week.filter((d) => d.isPast).map((d) => d.key)).toEqual(['2026-11-16', '2026-11-17']);
  });

  it('places plan blocks on their day and leaves other days empty', () => {
    const week = buildWeek({ weekStart: monday, plan, today: wednesdayNoon });
    expect(week[2].blocks.map((b) => b.title)).toEqual(['Essay']);
    expect(week[2]).toMatchObject({ plannedHours: 3, capacityHours: 4 });
    expect(week[4]).toMatchObject({ blocks: [], plannedHours: 0, capacityHours: 4 });
  });

  it('puts each task on its local due day, earliest deadline first', () => {
    const tasks = [
      { id: '1', title: 'Late quiz', dueDate: local(20, 23) },
      { id: '2', title: 'Morning exam', dueDate: local(20, 9) },
      { id: '3', title: 'Next week', dueDate: local(24) },
    ];
    const week = buildWeek({ weekStart: monday, plan, tasks, today: wednesdayNoon });
    expect(week[4].due.map((t) => t.title)).toEqual(['Morning exam', 'Late quiz']);
    expect(week.flatMap((d) => d.due).map((t) => t.id)).not.toContain('3');
  });

  it('totals planned hours and open deadlines for the week', () => {
    const tasks = [
      { id: '1', dueDate: local(17), completed: false },
      { id: '2', dueDate: local(18), completed: true },
    ];
    const summary = weekSummary(
      buildWeek({ weekStart: monday, plan, tasks, today: wednesdayNoon })
    );
    expect(summary).toEqual({ plannedHours: 4, dueCount: 1 });
  });

  it('asks for enough plan days to reach Sunday, capped at 60', () => {
    expect(planDaysFor(monday, wednesdayNoon)).toBe(5); // Wed → Sun
    expect(planDaysFor(new Date(2026, 10, 23), wednesdayNoon)).toBe(12);
    expect(planDaysFor(new Date(2026, 10, 9), wednesdayNoon)).toBe(1); // past week
    expect(planDaysFor(new Date(2027, 5, 7), wednesdayNoon)).toBe(60);
  });
});
