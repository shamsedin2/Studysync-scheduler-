import { describe, expect, it } from 'vitest';
import { compareTasks, courseStats, formatHours, plural } from './tasks';

const task = (overrides) => ({
  title: 'T',
  courseId: 'c1',
  dueDate: '2026-12-01T10:00:00Z',
  priority: 'medium',
  estimatedHours: 2,
  completed: false,
  ...overrides,
});

describe('compareTasks', () => {
  it('sorts by due date, then priority, then title (matches the API)', () => {
    const list = [
      task({ title: 'later', dueDate: '2026-12-05T10:00:00Z' }),
      task({ title: 'b-low', priority: 'low' }),
      task({ title: 'a-high', priority: 'high' }),
    ];
    expect(list.sort(compareTasks).map((t) => t.title)).toEqual(['a-high', 'b-low', 'later']);
  });
});

describe('courseStats', () => {
  it('counts open tasks, remaining hours and completion for one course', () => {
    const tasks = [
      task({ estimatedHours: 3 }),
      task({ estimatedHours: 1.5 }),
      task({ completed: true, estimatedHours: 4 }),
      task({ courseId: 'other', estimatedHours: 10 }),
    ];
    expect(courseStats(tasks, 'c1')).toEqual({
      total: 3,
      open: 2,
      done: 1,
      hoursRemaining: 4.5,
      completion: 33,
    });
  });

  it('handles a course with no tasks', () => {
    expect(courseStats([], 'c1')).toMatchObject({ total: 0, completion: 0 });
  });
});

describe('formatting', () => {
  it('formats hours and plurals', () => {
    expect(formatHours(1.5)).toBe('1.5 h');
    expect(formatHours(2)).toBe('2 h');
    expect(plural(1, 'task')).toBe('1 task');
    expect(plural(3, 'task')).toBe('3 tasks');
  });
});
