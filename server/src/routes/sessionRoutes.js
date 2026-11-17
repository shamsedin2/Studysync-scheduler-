const express = require('express');
const validate = require('../middleware/validate');
const { createSessionRules, listSessionRules } = require('../validators/sessionValidators');

/**
 * /api/sessions — requires a valid JWT (SSS-8)
 *   GET  /?from=&to=&taskId=   my focus sessions, newest first
 *   POST /                     log a finished focus session { taskId?, minutes, startedAt? }
 */
function createSessionRouter({ controller, authenticate }) {
  const router = express.Router();
  router.use(authenticate);

  router.get('/', listSessionRules, validate, controller.list);
  router.post('/', createSessionRules, validate, controller.create);

  return router;
}

module.exports = { createSessionRouter };
