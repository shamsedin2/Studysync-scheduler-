const AppError = require('../utils/AppError');

/**
 * JWT guard for protected routes (NFR-2).
 * Expects `Authorization: Bearer <token>`. On success it attaches
 * `req.user = { id }` for the controllers; otherwise it short-circuits the
 * middleware chain with a 401.
 */
function createAuthenticate(tokenService) {
  return function authenticate(req, _res, next) {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');

    if (scheme !== 'Bearer' || !token) {
      return next(AppError.unauthorized());
    }

    try {
      const { userId } = tokenService.verify(token);
      req.user = { id: userId };
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

module.exports = { createAuthenticate };
