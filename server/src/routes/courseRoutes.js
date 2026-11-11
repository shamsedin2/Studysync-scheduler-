const express = require('express');
const validate = require('../middleware/validate');
const {
  createCourseRules,
  updateCourseRules,
  courseIdRules,
} = require('../validators/courseValidators');

/**
 * /api/courses — all routes require a valid JWT (SSS-3)
 *   GET    /       list my courses
 *   POST   /       create a course
 *   GET    /:id    get one course
 *   PATCH  /:id    update name / color / credit hours
 *   DELETE /:id    soft-delete the course (and its tasks)
 */
function createCourseRouter({ controller, authenticate }) {
  const router = express.Router();
  router.use(authenticate);

  router.get('/', controller.list);
  router.post('/', createCourseRules, validate, controller.create);
  router.get('/:id', courseIdRules, validate, controller.get);
  router.patch('/:id', updateCourseRules, validate, controller.update);
  router.delete('/:id', courseIdRules, validate, controller.remove);

  return router;
}

module.exports = { createCourseRouter };
