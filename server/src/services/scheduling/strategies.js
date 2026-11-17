const { PRIORITY_RANK } = require('../../constants/task');

/**
 * Design pattern: **Strategy**.
 *
 * Students plan differently: some want to finish whatever is due first, some
 * want the important work done first, and some prefer a little of everything
 * every day. Instead of an if/else chain inside the scheduler, each approach
 * is a small object with the same interface:
 *
 *   order(a, b)                    comparator: which task gets a day's hours first
 *   dailyCapUnits(task, daysLeft)  most half-hour units one task may take on one day
 *
 * The scheduler (planner.js) is written once against that interface, so a new
 * strategy is added by writing one object here and registering it below. No
 * change to the scheduling algorithm, the service or the API is needed.
 *
 * Planning works in half-hour "units" (1 unit = 0.5 h) to avoid floating-point
 * drift such as 0.1 + 0.2 !== 0.3.
 */

const byDueDate = (a, b) => a.dueMs - b.dueMs;
const byPriority = (a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
const byTitle = (a, b) => a.title.localeCompare(b.title);

/** Runs comparators in turn until one of them separates the two tasks. */
const chain =
  (...comparators) =>
  (a, b) => {
    for (const compare of comparators) {
      const result = compare(a, b);
      if (result !== 0) return result;
    }
    return 0;
  };

const NO_CAP = () => Number.POSITIVE_INFINITY;

const deadline = Object.freeze({
  id: 'deadline',
  label: 'Deadline first',
  description: 'Finish whatever is due soonest before starting the next thing.',
  order: chain(byDueDate, byPriority, byTitle),
  dailyCapUnits: NO_CAP,
});

const priority = Object.freeze({
  id: 'priority',
  label: 'Priority first',
  description: 'High-priority work gets your hours first, then by due date.',
  order: chain(byPriority, byDueDate, byTitle),
  dailyCapUnits: NO_CAP,
});

const balanced = Object.freeze({
  id: 'balanced',
  label: 'Balanced',
  description: 'Spread each task evenly over the days left before it is due.',
  order: chain(byDueDate, byPriority, byTitle),
  // Even share of what is left: 6 h over 3 days → 2 h today
  dailyCapUnits: (task, daysLeft) => Math.ceil(task.remainingUnits / Math.max(1, daysLeft)),
});

const STRATEGIES = Object.freeze({ deadline, priority, balanced });
const STRATEGY_IDS = Object.freeze(Object.keys(STRATEGIES));
const DEFAULT_STRATEGY = 'balanced';

/** Looks up a strategy by id, falling back to the default for unknown ids. */
function getStrategy(id) {
  return STRATEGIES[id] || STRATEGIES[DEFAULT_STRATEGY];
}

/** Public description of every strategy, for the settings dropdown. */
const describeStrategies = () =>
  STRATEGY_IDS.map((id) => ({ id, label: STRATEGIES[id].label, description: STRATEGIES[id].description }));

module.exports = { STRATEGIES, STRATEGY_IDS, DEFAULT_STRATEGY, getStrategy, describeStrategies };
