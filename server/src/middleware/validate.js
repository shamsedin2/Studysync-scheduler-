const { validationResult } = require('express-validator');
const AppError = require('../utils/AppError');

/**
 * Runs after an array of express-validator rules. If any rule failed, it
 * responds 422 with a `{ field: message }` map the frontend can show next to
 * each input. Only the first error per field is reported.
 */
function validate(req, _res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const details = {};
  for (const error of result.array()) {
    const field = error.path || error.param;
    if (!details[field]) details[field] = error.msg;
  }
  return next(AppError.validation(details));
}

module.exports = validate;
