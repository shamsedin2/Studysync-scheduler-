import { describe, expect, it } from 'vitest';
import {
  dayContext,
  daysUntil,
  defaultDueDate,
  dueLabel,
  dueStatus,
  fromDayKey,
  nextDays,
  startOfWeek,
  toDateTimeLocal,
  toDayKey,
} from './dates';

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

describe('calendar helpers (SSS-5/6)', () => {
  it('formats and parses local day keys', () => {
    const d = new Date(2026, 10, 3, 23, 30); // Nov 3, 11:30 PM local
    expect(toDayKey(d)).toBe('2026-11-03');
    expect(fromDayKey('2026-11-03').getTime()).toBe(new Date(2026, 10, 3).getTime());
  });

  it('finds the Monday that starts the week', () => {
    expect(toDayKey(startOfWeek(new Date(2026, 10, 16)))).toBe('2026-11-16'); // Monday
    expect(toDayKey(startOfWeek(new Date(2026, 10, 22)))).toBe('2026-11-16'); // Sunday
    expect(toDayKey(startOfWeek(new Date(2026, 10, 18, 15)))).toBe('2026-11-16'); // Wednesday
  });

  it('sends the local date and timezone offset to the API', () => {
    const now = new Date(2026, 10, 16, 21, 0);
    expect(dayContext(now)).toEqual({ today: '2026-11-16', tzOffset: now.getTimezoneOffset() });
  });
});
