const asyncHandler = require('../utils/asyncHandler');

/** HTTP adapter for the study plan (SSS-5). */
function createPlanController(planService) {
  return {
    get: asyncHandler(async (req, res) => {
      const { today, tzOffset, days, strategy } = req.query;
      const plan = await planService.getPlan(req.user.id, { today, tzOffset, days, strategy });
      res.json({ plan });
    }),

    strategies: (_req, res) => {
      res.json({ strategies: planService.strategies() });
    },
  };
}

module.exports = { createPlanController };
