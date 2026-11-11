/**
 * AppError + factory helpers.
 *
 * Design pattern: **Factory**. Instead of sprinkling `new Error()` and magic
 * status codes through the services, each layer calls a named factory such as
 * `AppError.notFound('Course')`. The factory decides the HTTP status and a
 * consistent, user-safe message. The error-handling middleware then turns any
 * AppError into a uniform JSON response.
 */
class AppError extends Error {
  constructor(message, statusCode = 500, details = undefined) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.details = details;
    this.isOperational = true; // expected error, safe to show to the user
  }

  static badRequest(message = 'Bad request', details) {
    return new AppError(message, 400, details);
  }

  static validation(details) {
    return new AppError('Please fix the highlighted fields.', 422, details);
  }

  static unauthorized(message = 'Authentication required') {
    return new AppError(message, 401);
  }

  static forbidden(message = 'You do not have access to this resource') {
    return new AppError(message, 403);
  }

  static notFound(resource = 'Resource') {
    return new AppError(`${resource} not found`, 404);
  }

  static conflict(message = 'Resource already exists') {
    return new AppError(message, 409);
  }
}

module.exports = AppError;
