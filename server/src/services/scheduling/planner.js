const { addDays, dayIndex, localHour } = require('../../utils/dayKeys');
const { getStrategy } = require('./strategies');

/** Planning resolution: one unit is half an hour. */
const UNIT_MINUTES = 30;
const toHours = (units) => units / 2;

/**
 * A task due at or after this local hour may still be worked on during its
 * due day (an essay due 11:59 PM). Anything due earlier, such as a 9 AM exam,
 * has to be finished the day before.
 */
const SAME_DAY_CUTOFF_HOUR = 12;

/**
 * Prepares one task for planning:
 *  - remainingUnits: estimated hours minus focus time already logged on it,
 *    rounded up to the next half hour
 *  - lastDay: index of the last day it may be studied (0 = today)
 *  - behind: there is no study day left before the deadline, so it is
 *    scheduled as soon as possible, ahead of everything else
 */
function prepareTask(task, { loggedMinutesByTask, today, tzOffset }) {
  const loggedMinutes = loggedMinutesByTask[task.id] || 0;
  const remainingMinutes = Math.max(0, task.estimatedHours * 60 - loggedMinutes);
  const dueIdx = dayIndex(task.dueDate, today, tzOffset);
  const lastDay = localHour(task.dueDate, tzOffset) >= SAME_DAY_CUTOFF_HOUR ? dueIdx : dueIdx - 1;

  return {
    id: task.id,
    title: task.title,
    courseId: task.courseId,
    type: task.type,
    priority: task.priority,
    dueDate: task.dueDate,
    dueMs: new Date(task.dueDate).getTime(),
    remainingUnits: Math.ceil(remainingMinutes / UNIT_MINUTES),
    lastDay,
    behind: lastDay < 0,
  };
}

/**
 * Scheduling engine for SSS-5: turns open tasks into daily study blocks.
 *
 * Greedy, day-by-day allocation:
 *   for each day from today:
 *     capacity ← the student's available hours per day
 *     candidates ← tasks with hours left whose last study day is not past
 *                  (plus "behind" tasks, which always come first)
 *     sort candidates with the chosen strategy's comparator
 *     give each candidate min(hours left, strategy's daily cap, capacity left)
 *
 * Pure function: no database, no clock except the injectable `now`, so it is
 * fully unit-tested (tests/unit/planner.test.js).
 *
 * @param {object}   input
 * @param {object[]} input.tasks                Open (not completed) tasks
 * @param {object}   [input.loggedMinutesByTask] { [taskId]: minutes of focus already logged }
 * @param {string}   input.today                 Student's local date, "YYYY-MM-DD"
 * @param {number}   [input.tzOffset=0]           Date#getTimezoneOffset() of the student
 * @param {number}   [input.days=7]               How many days to plan
 * @param {number}   [input.hoursPerDay=4]        Study capacity per day
 * @param {string}   [input.strategy]             'balanced' | 'deadline' | 'priority'
 * @param {Date}     [input.now]                  Current time (injectable for tests)
 */
function generatePlan({
  tasks,
  loggedMinutesByTask = {},
  today,
  tzOffset = 0,
  days = 7,
  hoursPerDay = 4,
  strategy: strategyId,
  now = new Date(),
}) {
  const strategy = getStrategy(strategyId);
  const capacityUnits = Math.round(hoursPerDay * 2);
  const prepared = tasks
    .map((task) => prepareTask(task, { loggedMinutesByTask, today, tzOffset }))
    .filter((task) => task.remainingUnits > 0);
  const initialUnits = prepared.reduce((sum, t) => sum + t.remainingUnits, 0);

  // Behind tasks first (whatever the strategy), then the strategy decides
  const compare = (a, b) => Number(b.behind) - Number(a.behind) || strategy.order(a, b);

  const plan = [];
  for (let day = 0; day < days; day += 1) {
    let capacityLeft = capacityUnits;
    const blocks = [];

    const candidates = prepared
      .filter((t) => t.remainingUnits > 0 && (t.behind || t.lastDay >= day))
      .sort(compare);

    for (const task of candidates) {
      if (capacityLeft === 0) break;
      const daysLeft = task.behind ? 1 : task.lastDay - day + 1;
      const units = Math.min(task.remainingUnits, strategy.dailyCapUnits(task, daysLeft), capacityLeft);
      if (units <= 0) continue;

      task.remainingUnits -= units;
      capacityLeft -= units;
      blocks.push({
        taskId: task.id,
        courseId: task.courseId,
        title: task.title,
        type: task.type,
        priority: task.priority,
        dueDate: task.dueDate,
        hours: toHours(units),
      });
    }

    plan.push({
      date: addDays(today, day),
      capacityHours: toHours(capacityUnits),
      plannedHours: toHours(capacityUnits - capacityLeft),
      blocks,
    });
  }

  // Warnings: overdue work, and work that cannot fit before its deadline.
  // Tasks whose deadline is beyond the planning window are not judged yet.
  const warnings = [];
  for (const task of prepared) {
    const overdue = task.dueMs < now.getTime();
    const deadlineInWindow = task.lastDay < days;
    if (overdue || (deadlineInWindow && task.remainingUnits > 0)) {
      warnings.push({
        taskId: task.id,
        title: task.title,
        dueDate: task.dueDate,
        kind: overdue ? 'overdue' : 'not-enough-time',
        shortfallHours: toHours(task.remainingUnits),
      });
    }
  }

  const plannedUnits = plan.reduce((sum, d) => sum + d.plannedHours * 2, 0);
  return {
    strategy: strategy.id,
    hoursPerDay: toHours(capacityUnits),
    days: plan,
    warnings,
    totals: {
      remainingHours: toHours(initialUnits),
      plannedHours: toHours(plannedUnits),
    },
  };
}

module.exports = { generatePlan, prepareTask, SAME_DAY_CUTOFF_HOUR };
