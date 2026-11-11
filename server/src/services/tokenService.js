const jwt = require('jsonwebtoken');
const AppError = require('../utils/AppError');

/**
 * Issues and verifies JSON Web Tokens.
 * The token only carries the user id (`sub`), so the API stays stateless and
 * can scale horizontally (NFR-4).
 */
function createTokenService({ jwtSecret, jwtExpiresIn }) {
  if (!jwtSecret) throw new Error('JWT secret is required');

  return {
    sign(userId) {
      return jwt.sign({ sub: userId }, jwtSecret, { expiresIn: jwtExpiresIn });
    },

    verify(token) {
      try {
        const payload = jwt.verify(token, jwtSecret);
        return { userId: payload.sub };
      } catch {
        throw AppError.unauthorized('Your session has expired. Please log in again.');
      }
    },
  };
}

module.exports = { createTokenService };
