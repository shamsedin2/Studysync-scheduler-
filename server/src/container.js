/**
 * Composition root.
 *
 * The one place where the layers are wired together:
 *   repositories (data) → services (business logic) → controllers (HTTP)
 * Every other module receives its collaborators as arguments, which keeps
 * the layers decoupled and individually testable.
 */
const { createTokenService } = require('./services/tokenService');
const { createAuthService } = require('./services/authService');
const { createAuthController } = require('./controllers/authController');
const { createAuthenticate } = require('./middleware/authenticate');

function buildContainer({ config, repositories }) {
  const tokenService = createTokenService(config);

  const services = {
    auth: createAuthService({
      userRepository: repositories.userRepository,
      tokenService,
      bcryptRounds: config.bcryptRounds,
    }),
  };

  const controllers = {
    auth: createAuthController(services.auth),
  };

  return {
    services,
    controllers,
    authenticate: createAuthenticate(tokenService),
  };
}

module.exports = { buildContainer };
