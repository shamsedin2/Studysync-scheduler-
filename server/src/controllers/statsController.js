const asyncHandler = require('../utils/asyncHandler');

/** HTTP adapter for progress stats (SSS-10). */
function createStatsController(statsService) {
  return {
    get: asyncHandler(async (req, res) => {
      const { today, tzOffset, days } = req.query;
      const stats = await statsService.getProgress(req.user.id, { today, tzOffset, days });
      res.json({ stats });
    }),
  };
}

module.exports = { createStatsController };
