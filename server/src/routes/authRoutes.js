const express = require('express');
const rateLimit = require('express-rate-limit');
const validate = require('../middleware/validate');
const { registerRules, loginRules, updateProfileRules } = require('../validators/authValidators');

/**
 * /api/auth
 *   POST /register  → create account, returns { user, token }   (SSS-1)
 *   POST /login     → returns { user, token }                    (SSS-2)
 *   GET  /me        → current user (requires JWT)                (SSS-2)
 *   PATCH /me       → update name + study-plan settings (JWT)    (SSS-5)
 *
 * Logout is client-side: the SPA discards the token. Because JWTs are
 * stateless, nothing needs to be stored or revoked on the server for the MVP.
 */
function createAuthRouter({ controller, authenticate, enableRateLimit = true }) {
  const router = express.Router();

  // Slow down brute-force password guessing
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: { message: 'Too many attempts. Please wait a few minutes and try again.' } },
  });
  const limiter = enableRateLimit ? authLimiter : (_req, _res, next) => next();

  router.post('/register', limiter, registerRules, validate, controller.register);
  router.post('/login', limiter, loginRules, validate, controller.login);
  router.get('/me', authenticate, controller.me);
  router.patch('/me', authenticate, updateProfileRules, validate, controller.updateMe);

  return router;
}

module.exports = { createAuthRouter };
