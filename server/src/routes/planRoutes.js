const express = require('express');
const validate = require('../middleware/validate');
const { planRules } = require('../validators/planValidators');

/**
 * /api/plan — requires a valid JWT (SSS-5)
 *   GET /?today=YYYY-MM-DD&tzOffset=300&days=7&strategy=balanced
 *       daily study blocks + warnings, computed from open tasks
 *   GET /strategies
 *       the planning strategies a student can choose from
 */
function createPlanRouter({ controller, authenticate }) {
  const router = express.Router();
  router.use(authenticate);

  router.get('/strategies', controller.strategies);
  router.get('/', planRules, validate, controller.get);

  return router;
}

module.exports = { createPlanRouter };
