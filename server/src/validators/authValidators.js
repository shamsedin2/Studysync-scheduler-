const { body } = require('express-validator');
const { STRATEGY_IDS } = require('../services/scheduling/strategies');

const MIN_PASSWORD_LENGTH = 8; // SSS-1 acceptance criterion

const registerRules = [
  body('name')
    .isString()
    .withMessage('Name is required')
    .trim()
    .isLength({ min: 1, max: 60 })
    .withMessage('Name must be between 1 and 60 characters'),
  body('email')
    .isString()
    .withMessage('Email is required')
    .trim()
    .isEmail()
    .withMessage('Enter a valid email address')
    .isLength({ max: 254 }),
  body('password')
    .isString()
    .withMessage('Password is required')
    .isLength({ min: MIN_PASSWORD_LENGTH })
    .withMessage(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`)
    .isLength({ max: 128 })
    .withMessage('Password must be at most 128 characters'),
];

const loginRules = [
  body('email').isString().trim().notEmpty().withMessage('Email is required'),
  body('password').isString().notEmpty().withMessage('Password is required'),
];

/** PATCH /api/auth/me — name and study-plan settings (SSS-5). */
const updateProfileRules = [
  body('name')
    .optional()
    .isString()
    .trim()
    .isLength({ min: 1, max: 60 })
    .withMessage('Name must be between 1 and 60 characters'),
  body('availableHoursPerDay')
    .optional()
    .isFloat({ min: 1, max: 16 })
    .withMessage('Study hours per day must be between 1 and 16')
    .toFloat(),
  body('planStrategy')
    .optional()
    .isIn(STRATEGY_IDS)
    .withMessage(`Strategy must be one of: ${STRATEGY_IDS.join(', ')}`),
];

module.exports = { registerRules, loginRules, updateProfileRules, MIN_PASSWORD_LENGTH };
