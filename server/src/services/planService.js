const AppError = require('../utils/AppError');
const { generatePlan } = require('./scheduling/planner');
const { DEFAULT_STRATEGY, describeStrategies } = require('./scheduling/strategies');

/** Adds up logged focus minutes per task: { [taskId]: minutes }. */
function minutesByTask(sessions) {
  const totals = {};
  for (const session of sessions) {
    if (!session.taskId) continue;
    totals[session.taskId] = (totals[session.taskId] || 0) + session.minutes;
  }
  return totals;
}

/**
 * Study plan for SSS-5.
 *
 * The plan is computed on request rather than stored. Adding, editing or
 * completing a task, logging a focus session or changing a setting therefore
 * shows up in the plan straight away, and there is never a stale saved plan
 * to keep in sync.
 *
 * `sessionRepository` is optional so the plan still works without focus
 * sessions (it was built before SSS-8 and is tested both ways).
 */
function createPlanService({ taskRepository, userRepository, sessionRepository = null }) {
  return {
    strategies: describeStrategies,

    /**
     * @param {string} userId
     * @param {{ today: string, tzOffset?: number, days?: number, strategy?: string, now?: Date }} options
     */
    async getPlan(userId, { today, tzOffset = 0, days = 7, strategy, now } = {}) {
      const user = await userRepository.findById(userId);
      if (!user) throw AppError.unauthorized('Account no longer exists');

      const tasks = await taskRepository.findMany({ userId, deletedAt: null, completed: false });
      const sessions = sessionRepository ? await sessionRepository.findMany({ userId }) : [];

      return generatePlan({
        tasks,
        loggedMinutesByTask: minutesByTask(sessions),
        today,
        tzOffset,
        days,
        hoursPerDay: user.availableHoursPerDay,
        strategy: strategy || user.planStrategy || DEFAULT_STRATEGY,
        now,
      });
    },
  };
}

module.exports = { createPlanService, minutesByTask };
