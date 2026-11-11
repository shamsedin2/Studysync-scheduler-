const asyncHandler = require('../utils/asyncHandler');

/** HTTP adapter for the task service (SSS-4). */
function createTaskController(taskService) {
  return {
    list: asyncHandler(async (req, res) => {
      const { courseId, status } = req.query;
      const tasks = await taskService.list(req.user.id, { courseId, status });
      res.json({ tasks });
    }),

    get: asyncHandler(async (req, res) => {
      const task = await taskService.get(req.user.id, req.params.id);
      res.json({ task });
    }),

    create: asyncHandler(async (req, res) => {
      const task = await taskService.create(req.user.id, req.body);
      res.status(201).json({ task });
    }),

    update: asyncHandler(async (req, res) => {
      const task = await taskService.update(req.user.id, req.params.id, req.body);
      res.json({ task });
    }),

    setCompleted: asyncHandler(async (req, res) => {
      const task = await taskService.setCompleted(req.user.id, req.params.id, req.body.completed);
      res.json({ task });
    }),

    remove: asyncHandler(async (req, res) => {
      await taskService.remove(req.user.id, req.params.id);
      res.status(204).end();
    }),
  };
}

module.exports = { createTaskController };
