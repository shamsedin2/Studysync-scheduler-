/**
 * Pure helpers for task lists and per-course statistics.
 * Kept free of React so they are trivial to unit-test.
 */
const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };

/** Same ordering the API uses: due date, then priority, then title. */
export function compareTasks(a, b) {
  const byDue = new Date(a.dueDate) - new Date(b.dueDate);
  if (byDue !== 0) return byDue;
  const byPriority = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
  if (byPriority !== 0) return byPriority;
  return a.title.localeCompare(b.title);
}

/** Per-course numbers shown on the dashboard and course cards. */
export function courseStats(tasks, courseId) {
  const own = tasks.filter((t) => t.courseId === courseId);
  const open = own.filter((t) => !t.completed);
  const done = own.length - open.length;
  return {
    total: own.length,
    open: open.length,
    done,
    hoursRemaining: open.reduce((sum, t) => sum + Number(t.estimatedHours || 0), 0),
    completion: own.length === 0 ? 0 : Math.round((done / own.length) * 100),
  };
}

/** Formats 1 → "1 h", 1.5 → "1.5 h". */
export const formatHours = (hours) => `${Number(hours.toFixed(1))} h`;

/** "1 task" / "3 tasks" */
export const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** 25 → "25 min", 90 → "1 h 30 min", 120 → "2 h" */
export function formatMinutes(total) {
  const minutes = Math.round(total);
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}
