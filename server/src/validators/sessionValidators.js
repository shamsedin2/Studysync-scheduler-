const { body, query } = require('express-validator');

const createSessionRules = [
  body('taskId')
    .optional({ values: 'null' })
    .isMongoId()
    .withMessage('Choose one of your tasks'),
  body('minutes')
    .isInt({ min: 1, max: 240 })
    .withMessage('Minutes must be a whole number from 1 to 240')
    .toInt(),
  body('startedAt').optional().isISO8601({ strict: true }).withMessage('Enter a valid start time'),
];

const listSessionRules = [
  query('from').optional().isISO8601().withMessage('from must be a date'),
  query('to').optional().isISO8601().withMessage('to must be a date'),
  query('taskId').optional().isMongoId().withMessage('Invalid task filter'),
];

module.exports = { createSessionRules, listSessionRules };
