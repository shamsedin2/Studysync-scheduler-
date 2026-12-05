const express = require('express');
const { query } = require('express-validator');
const validate = require('../middleware/validate');
const { dayContextRules } = require('../validators/planValidators');

const statsRules = [
  ...dayContextRules,
  query('days').optional().isInt({ min: 7, max: 90 }).withMessage('days must be 7 to 90').toInt(),
];

/**
 * /api/stats — requires a valid JWT (SSS-10)
 *   GET /?today=YYYY-MM-DD&tzOffset=300&days=14
 *       daily focus minutes, weekly totals, streak and per-course progress
 */
function createStatsRouter({ controller, authenticate }) {
  const router = express.Router();
  router.use(authenticate);
  router.get('/', statsRules, validate, controller.get);
  return router;
}

module.exports = { createStatsRouter };
