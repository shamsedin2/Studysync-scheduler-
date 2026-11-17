const AppError = require('../utils/AppError');

/** Allow a little clock difference between browser and server. */
const CLOCK_SKEW_MS = 2 * 60_000;
const MAX_LIST = 500;

/**
 * Business logic for SSS-8 (focus timer sessions).
 *
 * The timer itself runs in the browser; when a focus period finishes the
 * client logs it here. A session may be linked to one of the user's own,
 * active tasks, or be general study with no task.
 */
function createSessionService({ sessionRepository, taskRepository }) {
  async function findOwnTask(userId, taskId) {
    const task = await taskRepository.findOne({ id: taskId, userId, deletedAt: null });
    if (!task) throw AppError.validation({ taskId: 'Choose one of your tasks' });
    return task;
  }

  return {
    /**
     * @param {string} userId
     * @param {{ taskId?: string|null, minutes: number, startedAt?: string }} input
     */
    async create(userId, { taskId = null, minutes, startedAt }) {
      const task = taskId ? await findOwnTask(userId, taskId) : null;
      const started = startedAt ? new Date(startedAt) : new Date(Date.now() - minutes * 60_000);
      if (started.getTime() > Date.now() + CLOCK_SKEW_MS) {
        throw AppError.validation({ startedAt: 'A session cannot start in the future' });
      }

      return sessionRepository.create({
        userId,
        taskId: task ? task.id : null,
        courseId: task ? task.courseId : null,
        startedAt: started,
        minutes,
      });
    },

    /**
     * Newest first. Date filtering happens here (not in the repository) so
     * both repository implementations stay simple equality-only stores.
     * @param {{ from?: string, to?: string, taskId?: string }} filters
     */
    async list(userId, { from, to, taskId } = {}) {
      const filter = { userId };
      if (taskId) filter.taskId = taskId;
      const sessions = await sessionRepository.findMany(filter, { sort: { startedAt: -1 } });
      const fromMs = from ? new Date(from).getTime() : -Infinity;
      const toMs = to ? new Date(to).getTime() : Infinity;
      return sessions
        .filter((s) => {
          const t = new Date(s.startedAt).getTime();
          return t >= fromMs && t < toMs;
        })
        .slice(0, MAX_LIST);
    },
  };
}

module.exports = { createSessionService };
