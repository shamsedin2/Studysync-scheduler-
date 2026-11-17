const { query } = require('express-validator');
const { STRATEGY_IDS } = require('../services/scheduling/strategies');
const { isDayKey } = require('../utils/dayKeys');

/**
 * Shared rules for day-based requests (plan and stats). The client sends its
 * local date and Date#getTimezoneOffset() so "today" means the student's today.
 */
const dayContextRules = [
  query('today')
    .custom(isDayKey)
    .withMessage('today must be a date in YYYY-MM-DD format'),
  query('tzOffset')
    .optional()
    .isInt({ min: -840, max: 840 })
    .withMessage('tzOffset must be minutes between -840 and 840')
    .toInt(),
];

const planRules = [
  ...dayContextRules,
  query('days').optional().isInt({ min: 1, max: 60 }).withMessage('days must be 1 to 60').toInt(),
  query('strategy')
    .optional()
    .isIn(STRATEGY_IDS)
    .withMessage(`strategy must be one of: ${STRATEGY_IDS.join(', ')}`),
];

module.exports = { planRules, dayContextRules };
