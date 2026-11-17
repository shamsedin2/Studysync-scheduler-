/**
 * Date helpers. All due dates travel as ISO strings (UTC) and are shown in
 * the student's local time zone.
 */
const DAY_MS = 86_400_000;

export function startOfDay(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Calendar days between today and the due date (0 = today, -1 = yesterday). */
export function daysUntil(dueDate, now = new Date()) {
  return Math.round((startOfDay(dueDate) - startOfDay(now)) / DAY_MS);
}

/**
 * Urgency bucket used for colour and grouping:
 *   overdue | today | soon (≤ 3 days) | week (≤ 7 days) | later
 */
export function dueStatus(dueDate, now = new Date()) {
  if (new Date(dueDate) < now) return 'overdue';
  const days = daysUntil(dueDate, now);
  if (days === 0) return 'today';
  if (days <= 3) return 'soon';
  if (days <= 7) return 'week';
  return 'later';
}

/** Short human label: "Overdue by 2 days", "Due today", "Due tomorrow", "In 5 days". */
export function dueLabel(dueDate, now = new Date()) {
  const days = daysUntil(dueDate, now);
  if (new Date(dueDate) < now) {
    if (days === 0) return 'Due earlier today';
    const late = Math.abs(days);
    return `Overdue by ${late} day${late === 1 ? '' : 's'}`;
  }
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  return `In ${days} days`;
}

/** "Wed, Nov 12, 11:59 PM" in the user's locale. */
export function formatDueDate(dueDate) {
  return new Date(dueDate).toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/** Value for <input type="datetime-local"> in local time: "2026-11-12T23:59". */
export function toDateTimeLocal(date) {
  const d = new Date(date);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Default due date for a new task: tomorrow at 11:59 PM. */
export function defaultDueDate(now = new Date()) {
  const d = startOfDay(now);
  d.setDate(d.getDate() + 1);
  d.setHours(23, 59, 0, 0);
  return toDateTimeLocal(d);
}

/** The next `count` days starting today, for the dashboard week strip. */
export function nextDays(count = 7, now = new Date()) {
  const first = startOfDay(now);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(first);
    d.setDate(first.getDate() + i);
    return d;
  });
}

export const isSameDay = (a, b) => startOfDay(a).getTime() === startOfDay(b).getTime();

export function greeting(now = new Date()) {
  const hour = now.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

/** Local calendar date as "YYYY-MM-DD" (the key the plan and stats APIs use). */
export function toDayKey(date = new Date()) {
  const d = new Date(date);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "2026-11-16" → Date at local midnight of that day. */
export function fromDayKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Monday of the week containing `date`, at local midnight. */
export function startOfWeek(date = new Date()) {
  const d = startOfDay(date);
  const mondayOffset = (d.getDay() + 6) % 7; // Sun → 6, Mon → 0
  d.setDate(d.getDate() - mondayOffset);
  return d;
}

export function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

/**
 * What the API needs to know about "today" for day-based endpoints: the local
 * date and the browser's UTC offset in minutes (Date#getTimezoneOffset).
 */
export function dayContext(now = new Date()) {
  return { today: toDayKey(now), tzOffset: now.getTimezoneOffset() };
}
