const crypto = require('crypto');

/**
 * Gives every request a short id, returned in the `X-Request-Id` header and
 * included in error logs and 500 responses. When a user reports "something
 * went wrong", the id they see links straight to the matching log line on
 * Render (see docs/DEBUGGING.md).
 */
function requestId(req, res, next) {
  const incoming = req.get('x-request-id');
  req.id = incoming && /^[\w-]{6,64}$/.test(incoming) ? incoming : crypto.randomUUID().slice(0, 8);
  res.set('X-Request-Id', req.id);
  next();
}

module.exports = requestId;
