/**
 * Calendar-day helpers for features that think in "the student's days"
 * (study plan, focus stats, calendar).
 *
 * The API stores instants in UTC, but a student's "Tuesday" depends on their
 * time zone. The client therefore sends two values with day-based requests:
 *
 *   today     "YYYY-MM-DD" — the student's local date
 *   tzOffset  minutes, exactly what JavaScript's Date#getTimezoneOffset()
 *             returns (UTC − local, so New York in winter is 300)
 *
 * A day key is a "YYYY-MM-DD" string. Internally a key is handled as the UTC
 * midnight of that date, which makes day arithmetic immune to DST shifts.
 */
const DAY_MS = 86_400_000;
const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;

/** "2026-11-16" → ms at UTC midnight of that date (NaN when invalid). */
function parseDayKey(key) {
  if (typeof key !== 'string' || !DAY_KEY.test(key)) return NaN;
  const [y, m, d] = key.split('-').map(Number);
  const ms = Date.UTC(y, m - 1, d);
  // Reject impossible dates such as 2026-02-31 (Date.UTC would roll them over)
  return toDayKeyFromUtcMs(ms) === key ? ms : NaN;
}

function toDayKeyFromUtcMs(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

const isDayKey = (key) => !Number.isNaN(parseDayKey(key));

/** addDays("2026-11-30", 1) → "2026-12-01" */
function addDays(key, days) {
  return toDayKeyFromUtcMs(parseDayKey(key) + days * DAY_MS);
}

/** Shifts a UTC instant into the student's wall-clock time (as a UTC Date). */
function toLocal(instant, tzOffset = 0) {
  return new Date(new Date(instant).getTime() - tzOffset * 60_000);
}

/** The student's local day key for an instant. */
function localDayKey(instant, tzOffset = 0) {
  return toLocal(instant, tzOffset).toISOString().slice(0, 10);
}

/** Local hour (0–23) of an instant in the student's time zone. */
function localHour(instant, tzOffset = 0) {
  return toLocal(instant, tzOffset).getUTCHours();
}

/** Whole days from `startKey` to the local day of `instant` (negative = before). */
function dayIndex(instant, startKey, tzOffset = 0) {
  return Math.round((parseDayKey(localDayKey(instant, tzOffset)) - parseDayKey(startKey)) / DAY_MS);
}

/** The UTC instant at which the student's local day `key` begins. */
function startOfLocalDay(key, tzOffset = 0) {
  return new Date(parseDayKey(key) + tzOffset * 60_000);
}

module.exports = {
  DAY_MS,
  parseDayKey,
  isDayKey,
  addDays,
  localDayKey,
  localHour,
  dayIndex,
  startOfLocalDay,
};
