const { body, param, query } = require('express-validator');
const { TASK_TYPES, PRIORITIES } = require('../constants/task');

const idParam = param('id').isMongoId().withMessage('Invalid task id');

const fieldRules = (optional = false) => {
  const maybe = (chain) => (optional ? chain.optional() : chain);
  return [
    maybe(body('title'))
      .isString()
      .withMessage('Title is required')
      .trim()
      .isLength({ min: 1, max: 120 })
      .withMessage('Title must be between 1 and 120 characters'),
    maybe(body('courseId')).isMongoId().withMessage('Choose a course'),
    maybe(body('type'))
      .isIn(TASK_TYPES)
      .withMessage(`Type must be one of: ${TASK_TYPES.join(', ')}`),
    maybe(body('dueDate'))
      .isISO8601({ strict: true })
      .withMessage('Enter a valid due date'),
    body('priority')
      .optional()
      .isIn(PRIORITIES)
      .withMessage(`Priority must be one of: ${PRIORITIES.join(', ')}`),
    maybe(body('estimatedHours'))
      .isFloat({ min: 0.5, max: 200 })
      .withMessage('Estimated hours must be between 0.5 and 200')
      .toFloat(),
    body('notes')
      .optional()
      .isString()
      .isLength({ max: 500 })
      .withMessage('Notes must be at most 500 characters'),
  ];
};

const listRules = [
  query('courseId').optional().isMongoId().withMessage('Invalid course filter'),
  query('status')
    .optional()
    .isIn(['all', 'open', 'completed'])
    .withMessage('Status must be all, open or completed'),
];

const completeRules = [
  idParam,
  body('completed').isBoolean({ strict: true }).withMessage('completed must be true or false'),
];

module.exports = {
  createTaskRules: fieldRules(false),
  updateTaskRules: [idParam, ...fieldRules(true)],
  taskIdRules: [idParam],
  listTaskRules: listRules,
  completeTaskRules: completeRules,
};
