const AppError = require('../utils/AppError');
const { Events } = require('../utils/EventBus');
const { PRIORITY_RANK } = require('../constants/task');

const EDITABLE_FIELDS = ['title', 'courseId', 'type', 'dueDate', 'priority', 'estimatedHours', 'notes'];

function pickEditable(input) {
  const result = {};
  for (const field of EDITABLE_FIELDS) {
    if (input[field] !== undefined) result[field] = input[field];
  }
  if (typeof result.title === 'string') result.title = result.title.trim();
  if (typeof result.notes === 'string') result.notes = result.notes.trim();
  if (result.dueDate !== undefined) result.dueDate = new Date(result.dueDate);
  return result;
}

/**
 * SSS-4 acceptance criterion: "Tasks are listed in due-date order".
 * Ties are broken by priority (high first) then title, so the order is stable.
 */
function compareTasks(a, b) {
  const byDue = new Date(a.dueDate) - new Date(b.dueDate);
  if (byDue !== 0) return byDue;
  const byPriority = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
  if (byPriority !== 0) return byPriority;
  return a.title.localeCompare(b.title);
}

/**
 * Business logic for SSS-4 (task management).
 * Subscribes to COURSE_DELETED so a course's tasks disappear with it.
 */
function createTaskService({ taskRepository, courseRepository, eventBus }) {
  const activeFilter = (userId) => ({ userId, deletedAt: null });

  /** A task may only be attached to one of the user's own, non-deleted courses. */
  async function assertOwnCourse(userId, courseId) {
    const course = await courseRepository.findOne({ id: courseId, userId, deletedAt: null });
    if (!course) throw AppError.validation({ courseId: 'Choose one of your courses' });
  }

  async function getOwned(userId, taskId) {
    const task = await taskRepository.findOne({ ...activeFilter(userId), id: taskId });
    if (!task) throw AppError.notFound('Task');
    return task;
  }

  // Observer: cascade soft-delete when a course is removed
  eventBus.subscribe(Events.COURSE_DELETED, async ({ userId, courseId, deletedAt }) => {
    await taskRepository.updateMany({ ...activeFilter(userId), courseId }, { deletedAt });
  });

  return {
    /**
     * @param {string} userId
     * @param {{ courseId?: string, status?: 'open' | 'completed' | 'all' }} filters
     */
    async list(userId, { courseId, status = 'all' } = {}) {
      const filter = activeFilter(userId);
      if (courseId) filter.courseId = courseId;
      if (status === 'open') filter.completed = false;
      if (status === 'completed') filter.completed = true;

      const tasks = await taskRepository.findMany(filter, { sort: { dueDate: 1 } });
      return tasks.sort(compareTasks);
    },

    get: getOwned,

    async create(userId, input) {
      const data = pickEditable(input);
      await assertOwnCourse(userId, data.courseId);
      return taskRepository.create({
        priority: 'medium',
        notes: '',
        ...data,
        userId,
        completed: false,
        completedAt: null,
        deletedAt: null,
      });
    },

    async update(userId, taskId, input) {
      await getOwned(userId, taskId);
      const updates = pickEditable(input);
      if (Object.keys(updates).length === 0) {
        throw AppError.badRequest('Provide at least one field to update');
      }
      if (updates.courseId) await assertOwnCourse(userId, updates.courseId);
      return taskRepository.updateOne({ ...activeFilter(userId), id: taskId }, updates);
    },

    /** Mark a task complete / not complete (SSS-4). */
    async setCompleted(userId, taskId, completed) {
      await getOwned(userId, taskId);
      return taskRepository.updateOne(
        { ...activeFilter(userId), id: taskId },
        { completed, completedAt: completed ? new Date() : null }
      );
    },

    async remove(userId, taskId) {
      await getOwned(userId, taskId);
      await taskRepository.updateOne(
        { ...activeFilter(userId), id: taskId },
        { deletedAt: new Date() }
      );
    },
  };
}

module.exports = { createTaskService, compareTasks, EDITABLE_FIELDS };
