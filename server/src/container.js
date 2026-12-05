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
const { createPlanService } = require('./services/planService');
const { createSessionService } = require('./services/sessionService');
const { createStatsService } = require('./services/statsService');
const { createAuthController } = require('./controllers/authController');
const { createCourseController } = require('./controllers/courseController');
const { createTaskController } = require('./controllers/taskController');
const { createPlanController } = require('./controllers/planController');
const { createSessionController } = require('./controllers/sessionController');
const { createStatsController } = require('./controllers/statsController');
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
    sessions: createSessionService({
      sessionRepository: repositories.sessionRepository,
      taskRepository: repositories.taskRepository,
    }),
    stats: createStatsService({
      taskRepository: repositories.taskRepository,
      courseRepository: repositories.courseRepository,
      sessionRepository: repositories.sessionRepository,
    }),
    plan: createPlanService({
      taskRepository: repositories.taskRepository,
      userRepository: repositories.userRepository,
      sessionRepository: repositories.sessionRepository,
    }),
  };

  const controllers = {
    auth: createAuthController(services.auth),
    courses: createCourseController(services.courses),
    tasks: createTaskController(services.tasks),
    plan: createPlanController(services.plan),
    sessions: createSessionController(services.sessions),
    stats: createStatsController(services.stats),
  };

  return {
    services,
    eventBus,
    controllers,
    authenticate: createAuthenticate(tokenService),
  };
}

module.exports = { buildContainer };
