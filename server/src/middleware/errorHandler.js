const AppError = require('../utils/AppError');

/** 404 for any route that no router matched. */
function notFoundHandler(req, _res, next) {
  next(AppError.notFound(`Route ${req.method} ${req.originalUrl}`));
}

/**
 * Central error handler — the last link in the middleware chain.
 * Every error leaves the API in the same shape:
 *   { error: { message, details? } }
 * Unexpected errors are logged and hidden behind a generic message so that
 * stack traces and internals never leak to the client (NFR-2).
 */
function errorHandler(err, req, res, _next) {
  let error = err;

  // Malformed JSON body sent by the client
  if (err.type === 'entity.parse.failed') {
    error = AppError.badRequest('Request body must be valid JSON');
  }

  // Mongoose: invalid ObjectId in a query
  if (err.name === 'CastError') {
    error = AppError.badRequest(`Invalid ${err.path}`);
  }

  // MongoDB duplicate key (e.g. unique email index)
  if (err.code === 11000) {
    error = AppError.conflict('A record with that value already exists');
  }

  const statusCode = error.statusCode || 500;
  const isOperational = Boolean(error.isOperational);

  if (!isOperational) {
    // Full detail goes to the server log only, tagged with the request id
    console.error(`[${req.id || '-'}] Unexpected error on ${req.method} ${req.originalUrl}:`, err);
  }

  res.status(statusCode).json({
    error: {
      message: isOperational ? error.message : 'Something went wrong. Please try again.',
      ...(error.details ? { details: error.details } : {}),
      // Lets a user quote an id that matches the log line (docs/DEBUGGING.md)
      ...(!isOperational && req.id ? { requestId: req.id } : {}),
    },
  });
}

module.exports = { notFoundHandler, errorHandler };
