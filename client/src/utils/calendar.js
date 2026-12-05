import { addDays, startOfDay, toDayKey } from './dates';

const DAY_MS = 86_400_000;

/** Whole days from `from` to `to` (both treated as local calendar days). */
export const daysBetween = (from, to) => Math.round((startOfDay(to) - startOfDay(from)) / DAY_MS);

/**
 * How many days of plan the calendar must request so the plan (which always
 * starts today) reaches the end of the week being viewed. The API plans up
 * to 60 days ahead.
 */
export function planDaysFor(weekStart, today = new Date()) {
  const weekEnd = addDays(weekStart, 6);
  return Math.min(60, Math.max(1, daysBetween(today, weekEnd) + 1));
}

/**
 * Builds the seven columns of the weekly calendar (SSS-6) from the study plan
 * and the task list. Pure, so it is unit-tested without React.
 *
 * Each day: { key, date, isToday, isPast, blocks, due, plannedHours, capacityHours }
 *   blocks  study blocks the plan gave that day (none for past days)
 *   due     tasks whose deadline falls on that day, earliest first
 */
export function buildWeek({ weekStart, plan, tasks = [], today = new Date() }) {
  const planByDate = Object.fromEntries((plan?.days || []).map((day) => [day.date, day]));
  const todayKey = toDayKey(today);

  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(weekStart, i);
    const key = toDayKey(date);
    const planned = planByDate[key];
    const due = tasks
      .filter((task) => toDayKey(new Date(task.dueDate)) === key)
      .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));

    return {
      key,
      date,
      isToday: key === todayKey,
      isPast: key < todayKey,
      blocks: planned?.blocks || [],
      due,
      plannedHours: planned?.plannedHours || 0,
      capacityHours: planned?.capacityHours ?? plan?.hoursPerDay ?? 0,
    };
  });
}

/** Week totals for the summary line. */
export function weekSummary(week) {
  return {
    plannedHours: week.reduce((sum, day) => sum + day.plannedHours, 0),
    dueCount: week.reduce((sum, day) => sum + day.due.filter((t) => !t.completed).length, 0),
  };
}

/** "Nov 16 – 22, 2026" or "Nov 30 – Dec 6, 2026" */
export function weekRangeLabel(weekStart) {
  const end = addDays(weekStart, 6);
  const sameMonth = weekStart.getMonth() === end.getMonth();
  const startLabel = weekStart.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const endLabel = end.toLocaleDateString(
    undefined,
    sameMonth ? { day: 'numeric' } : { month: 'short', day: 'numeric' }
  );
  return `${startLabel} – ${endLabel}, ${end.getFullYear()}`;
}
