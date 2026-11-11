const bcrypt = require('bcryptjs');
const AppError = require('../utils/AppError');

/** Strip private fields before a user object ever leaves the service layer. */
function toPublicUser(user) {
  if (!user) return null;
  const { passwordHash: _passwordHash, googleTokens: _googleTokens, ...publicUser } = user;
  return publicUser;
}

// One generic message for every login failure so attackers cannot learn
// whether the email or the password was wrong (SSS-2 acceptance criterion).
const INVALID_CREDENTIALS = 'Invalid email or password';

/**
 * Business logic for SSS-1 (registration) and SSS-2 (login).
 * Depends only on a user repository + token service, both injected.
 */
function createAuthService({ userRepository, tokenService, bcryptRounds = 10 }) {
  // A real hash of a random string, used to keep login timing constant when
  // the email does not exist (see login below).
  let dummyHash;
  const getDummyHash = () => {
    if (!dummyHash) dummyHash = bcrypt.hashSync(`no-user-${Date.now()}`, bcryptRounds);
    return dummyHash;
  };

  return {
    async register({ name, email, password }) {
      const normalizedEmail = email.trim().toLowerCase();

      const existing = await userRepository.findOne({ email: normalizedEmail });
      if (existing) {
        throw AppError.conflict('An account with this email already exists');
      }

      const passwordHash = await bcrypt.hash(password, bcryptRounds);
      let user;
      try {
        user = await userRepository.create({
          name: name.trim(),
          email: normalizedEmail,
          passwordHash,
        });
      } catch (error) {
        // Race condition: two sign-ups with the same email at the same time
        if (error.code === 11000) {
          throw AppError.conflict('An account with this email already exists');
        }
        throw error;
      }

      return { user: toPublicUser(user), token: tokenService.sign(user.id) };
    },

    async login({ email, password }) {
      const user = await userRepository.findOne({ email: email.trim().toLowerCase() });

      // Always run bcrypt.compare, even when the user does not exist, so the
      // response time does not reveal which emails are registered.
      const hashToCompare = user ? user.passwordHash : getDummyHash();
      const passwordMatches = await bcrypt.compare(password, hashToCompare);

      if (!user || !passwordMatches) {
        throw AppError.unauthorized(INVALID_CREDENTIALS);
      }

      return { user: toPublicUser(user), token: tokenService.sign(user.id) };
    },

    async getProfile(userId) {
      const user = await userRepository.findById(userId);
      if (!user) throw AppError.unauthorized('Account no longer exists');
      return toPublicUser(user);
    },
  };
}

module.exports = { createAuthService, toPublicUser, INVALID_CREDENTIALS };
