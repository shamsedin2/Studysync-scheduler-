/**
 * Composition root.
 *
 * The one place where the layers are wired together:
 *   repositories (data) → services (business logic) → controllers (HTTP)
 * Every other module receives its collaborators as arguments, which keeps
 * the layers decoupled and individually testable.
 */
const { EventBus } = require('./utils/EventBus');
const { createTokenService } = require('./services/tokenService');
const { createAuthService } = require('./services/authService');
const { createCourseService } = require('./services/courseService');
const { createTaskService } = require('./services/taskService');
const { createAuthController } = require('./controllers/authController');
const { createCourseController } = require('./controllers/courseController');
const { createTaskController } = require('./controllers/taskController');
const { createAuthenticate } = require('./middleware/authenticate');

function buildContainer({ config, repositories }) {
  const tokenService = createTokenService(config);
  const eventBus = new EventBus();

  const services = {
    auth: createAuthService({
      userRepository: repositories.userRepository,
      tokenService,
      bcryptRounds: config.bcryptRounds,
    }),
    courses: createCourseService({
      courseRepository: repositories.courseRepository,
      eventBus,
    }),
    tasks: createTaskService({
      taskRepository: repositories.taskRepository,
      courseRepository: repositories.courseRepository,
      eventBus,
    }),
  };

  const controllers = {
    auth: createAuthController(services.auth),
    courses: createCourseController(services.courses),
    tasks: createTaskController(services.tasks),
  };

  return {
    services,
    eventBus,
    controllers,
    authenticate: createAuthenticate(tokenService),
  };
}

module.exports = { buildContainer };
