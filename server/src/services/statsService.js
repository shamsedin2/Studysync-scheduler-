const { addDays, localDayKey } = require('../utils/dayKeys');

/**
 * Progress numbers for SSS-10, computed from tasks, courses and focus sessions.
 *
 * `computeStats` is pure (no database, no clock) so the arithmetic is unit
 * tested directly. "This week" is the rolling last 7 days including today,
 * compared with the 7 days before it, in the student's own time zone.
 */
function computeStats({ tasks, courses, sessions, today, tzOffset = 0, days = 14 }) {
  const dayOf = (instant) => localDayKey(instant, tzOffset);
  const firstDay = addDays(today, -(days - 1));

  // Daily focus minutes and completions for the chart window
  const daily = Array.from({ length: days }, (_, i) => ({
    date: addDays(firstDay, i),
    minutes: 0,
    tasksCompleted: 0,
  }));
  const byDate = Object.fromEntries(daily.map((d) => [d.date, d]));

  const minutesByDay = {};
  for (const s of sessions) {
    const key = dayOf(s.startedAt);
    minutesByDay[key] = (minutesByDay[key] || 0) + s.minutes;
    if (byDate[key]) byDate[key].minutes += s.minutes;
  }
  const completedDays = tasks.filter((t) => t.completed && t.completedAt).map((t) => dayOf(t.completedAt));
  for (const key of completedDays) if (byDate[key]) byDate[key].tasksCompleted += 1;

  // Rolling weeks: [today-6, today] vs [today-13, today-7]
  const inRange = (key, from, to) => key >= from && key <= to;
  const thisWeek = [addDays(today, -6), today];
  const lastWeek = [addDays(today, -13), addDays(today, -7)];
  const sumMinutes = ([from, to]) =>
    Object.entries(minutesByDay).reduce((sum, [key, m]) => (inRange(key, from, to) ? sum + m : sum), 0);
  const countCompleted = ([from, to]) => completedDays.filter((key) => inRange(key, from, to)).length;

  // Streak: consecutive days with focus, ending today (or yesterday if today has none yet)
  let streakDays = 0;
  let cursor = minutesByDay[today] ? today : addDays(today, -1);
  while (minutesByDay[cursor]) {
    streakDays += 1;
    cursor = addDays(cursor, -1);
  }

  const open = tasks.filter((t) => !t.completed);
  const courseStats = courses.map((course) => {
    const own = tasks.filter((t) => t.courseId === course.id);
    return {
      courseId: course.id,
      name: course.name,
      color: course.color,
      tasksTotal: own.length,
      tasksDone: own.filter((t) => t.completed).length,
      estimatedHours: own.reduce((sum, t) => sum + t.estimatedHours, 0),
      focusMinutes: sessions.filter((s) => s.courseId === course.id).reduce((sum, s) => sum + s.minutes, 0),
    };
  });

  return {
    range: { from: firstDay, to: today },
    daily,
    totals: {
      focusMinutesThisWeek: sumMinutes(thisWeek),
      focusMinutesLastWeek: sumMinutes(lastWeek),
      tasksCompletedThisWeek: countCompleted(thisWeek),
      tasksCompletedLastWeek: countCompleted(lastWeek),
      streakDays,
      openTasks: open.length,
      openHours: open.reduce((sum, t) => sum + t.estimatedHours, 0),
      focusMinutesAllTime: sessions.reduce((sum, s) => sum + s.minutes, 0),
    },
    courses: courseStats,
  };
}

/** Loads the signed-in user's data and computes their progress. */
function createStatsService({ taskRepository, courseRepository, sessionRepository }) {
  return {
    async getProgress(userId, { today, tzOffset = 0, days = 14 }) {
      const [tasks, courses, sessions] = await Promise.all([
        taskRepository.findMany({ userId, deletedAt: null }),
        courseRepository.findMany({ userId, deletedAt: null }),
        sessionRepository.findMany({ userId }),
      ]);
      courses.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
      return computeStats({ tasks, courses, sessions, today, tzOffset, days });
    },
  };
}

module.exports = { createStatsService, computeStats };
