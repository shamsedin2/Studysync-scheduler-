const asyncHandler = require('../utils/asyncHandler');

/** HTTP adapter for focus sessions (SSS-8). */
function createSessionController(sessionService) {
  return {
    list: asyncHandler(async (req, res) => {
      const { from, to, taskId } = req.query;
      const sessions = await sessionService.list(req.user.id, { from, to, taskId });
      res.json({ sessions });
    }),

    create: asyncHandler(async (req, res) => {
      const { taskId, minutes, startedAt } = req.body;
      const session = await sessionService.create(req.user.id, { taskId, minutes, startedAt });
      res.status(201).json({ session });
    }),
  };
}

module.exports = { createSessionController };
