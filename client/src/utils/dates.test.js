import { describe, expect, it } from 'vitest';
import { daysUntil, defaultDueDate, dueLabel, dueStatus, nextDays, toDateTimeLocal } from './dates';

// Fixed "now": Wednesday 11 Nov 2026, 10:00 local time
const now = new Date(2026, 10, 11, 10, 0);
const at = (day, hour = 23, minute = 59) => new Date(2026, 10, day, hour, minute);

describe('dueStatus', () => {
  it('buckets tasks by urgency', () => {
    expect(dueStatus(at(10), now)).toBe('overdue');
    expect(dueStatus(at(11, 9), now)).toBe('overdue'); // earlier today
    expect(dueStatus(at(11), now)).toBe('today');
    expect(dueStatus(at(13), now)).toBe('soon');
    expect(dueStatus(at(17), now)).toBe('week');
    expect(dueStatus(at(25), now)).toBe('later');
  });
});

describe('dueLabel', () => {
  it('describes deadlines in plain words', () => {
    expect(dueLabel(at(9), now)).toBe('Overdue by 2 days');
    expect(dueLabel(at(10), now)).toBe('Overdue by 1 day');
    expect(dueLabel(at(11, 8), now)).toBe('Due earlier today');
    expect(dueLabel(at(11), now)).toBe('Due today');
    expect(dueLabel(at(12), now)).toBe('Due tomorrow');
    expect(dueLabel(at(16), now)).toBe('In 5 days');
  });
});

describe('date helpers', () => {
  it('daysUntil counts calendar days, not 24h periods', () => {
    expect(daysUntil(at(12, 0, 30), now)).toBe(1);
  });

  it('toDateTimeLocal formats for datetime-local inputs', () => {
    expect(toDateTimeLocal(at(5, 9, 7))).toBe('2026-11-05T09:07');
  });

  it('defaultDueDate is tomorrow at 11:59 PM', () => {
    expect(defaultDueDate(now)).toBe('2026-11-12T23:59');
  });

  it('nextDays starts today and returns consecutive days', () => {
    const days = nextDays(7, now);
    expect(days).toHaveLength(7);
    expect(days[0].getDate()).toBe(11);
    expect(days[6].getDate()).toBe(17);
  });
});
