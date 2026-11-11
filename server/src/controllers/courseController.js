const asyncHandler = require('../utils/asyncHandler');

/** HTTP adapter for the course service (SSS-3). */
function createCourseController(courseService) {
  return {
    list: asyncHandler(async (req, res) => {
      const courses = await courseService.list(req.user.id);
      res.json({ courses });
    }),

    get: asyncHandler(async (req, res) => {
      const course = await courseService.get(req.user.id, req.params.id);
      res.json({ course });
    }),

    create: asyncHandler(async (req, res) => {
      const course = await courseService.create(req.user.id, req.body);
      res.status(201).json({ course });
    }),

    update: asyncHandler(async (req, res) => {
      const course = await courseService.update(req.user.id, req.params.id, req.body);
      res.json({ course });
    }),

    remove: asyncHandler(async (req, res) => {
      await courseService.remove(req.user.id, req.params.id);
      res.status(204).end();
    }),
  };
}

module.exports = { createCourseController };
