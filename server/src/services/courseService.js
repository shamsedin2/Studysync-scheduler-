const AppError = require('../utils/AppError');
const { Events } = require('../utils/EventBus');

const EDITABLE_FIELDS = ['name', 'color', 'creditHours'];

/** Keep only the fields a client is allowed to set (prevents mass assignment). */
function pickEditable(input) {
  const result = {};
  for (const field of EDITABLE_FIELDS) {
    if (input[field] !== undefined) result[field] = input[field];
  }
  if (typeof result.name === 'string') result.name = result.name.trim();
  if (typeof result.color === 'string') result.color = result.color.toLowerCase();
  return result;
}

/**
 * Business logic for SSS-3 (course management).
 *
 * Every query is scoped by userId, so a user can never read or change another
 * user's courses — a request for someone else's course simply gets a 404.
 * Deleting a course publishes a COURSE_DELETED event (Observer pattern).
 */
function createCourseService({ courseRepository, eventBus }) {
  const activeFilter = (userId) => ({ userId, deletedAt: null });

  async function assertUniqueName(userId, name, ignoreId) {
    const courses = await courseRepository.findMany(activeFilter(userId));
    const clash = courses.find(
      (c) => c.id !== ignoreId && c.name.toLowerCase() === name.toLowerCase()
    );
    if (clash) throw AppError.conflict(`You already have a course named "${clash.name}"`);
  }

  return {
    async list(userId) {
      // Sorted here, not by the database, so "biology" and "Biology" sort
      // together: MongoDB's default collation is case-sensitive (Z before a).
      const courses = await courseRepository.findMany(activeFilter(userId));
      return courses.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
    },

    async get(userId, courseId) {
      const course = await courseRepository.findOne({ ...activeFilter(userId), id: courseId });
      if (!course) throw AppError.notFound('Course');
      return course;
    },

    async create(userId, input) {
      const data = pickEditable(input);
      await assertUniqueName(userId, data.name);
      return courseRepository.create({ ...data, userId, deletedAt: null });
    },

    async update(userId, courseId, input) {
      await this.get(userId, courseId);
      const updates = pickEditable(input);
      if (Object.keys(updates).length === 0) {
        throw AppError.badRequest('Provide at least one field to update');
      }
      if (updates.name) await assertUniqueName(userId, updates.name, courseId);
      return courseRepository.updateOne({ ...activeFilter(userId), id: courseId }, updates);
    },

    async remove(userId, courseId) {
      await this.get(userId, courseId);
      const deletedAt = new Date();
      await courseRepository.updateOne({ ...activeFilter(userId), id: courseId }, { deletedAt });
      // Observer: let other modules (e.g. tasks) react without coupling to them
      await eventBus.publish(Events.COURSE_DELETED, { userId, courseId, deletedAt });
    },
  };
}

module.exports = { createCourseService, EDITABLE_FIELDS };
