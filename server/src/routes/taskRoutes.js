const express = require('express');
const validate = require('../middleware/validate');
const {
  createTaskRules,
  updateTaskRules,
  taskIdRules,
  listTaskRules,
  completeTaskRules,
} = require('../validators/taskValidators');

/**
 * /api/tasks — all routes require a valid JWT (SSS-4)
 *   GET    /?courseId=&status=   list my tasks in due-date order
 *   POST   /                     create a task
 *   GET    /:id                  get one task
 *   PATCH  /:id                  edit a task
 *   PATCH  /:id/complete         { completed: true|false }
 *   DELETE /:id                  soft-delete a task
 */
function createTaskRouter({ controller, authenticate }) {
  const router = express.Router();
  router.use(authenticate);

  router.get('/', listTaskRules, validate, controller.list);
  router.post('/', createTaskRules, validate, controller.create);
  router.get('/:id', taskIdRules, validate, controller.get);
  router.patch('/:id', updateTaskRules, validate, controller.update);
  router.patch('/:id/complete', completeTaskRules, validate, controller.setCompleted);
  router.delete('/:id', taskIdRules, validate, controller.remove);

  return router;
}

module.exports = { createTaskRouter };
