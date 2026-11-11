const { body, param } = require('express-validator');

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

const idParam = param('id').isMongoId().withMessage('Invalid course id');

/** Field rules; `optional` is true for PATCH so any subset may be sent. */
const fieldRules = (optional = false) => {
  const maybe = (chain) => (optional ? chain.optional() : chain);
  return [
    maybe(body('name'))
      .isString()
      .withMessage('Course name is required')
      .trim()
      .isLength({ min: 1, max: 80 })
      .withMessage('Course name must be between 1 and 80 characters'),
    maybe(body('color'))
      .isString()
      .withMessage('Color is required')
      .matches(HEX_COLOR)
      .withMessage('Color must be a hex value like #4f46e5'),
    maybe(body('creditHours'))
      .isFloat({ min: 0, max: 12 })
      .withMessage('Credit hours must be a number from 0 to 12')
      .toFloat(),
  ];
};

module.exports = {
  createCourseRules: fieldRules(false),
  updateCourseRules: [idParam, ...fieldRules(true)],
  courseIdRules: [idParam],
};
