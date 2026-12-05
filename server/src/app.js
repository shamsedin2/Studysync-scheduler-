const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');

const { config: defaultConfig } = require('./config/env');
const { buildContainer } = require('./container');
const { createAuthRouter } = require('./routes/authRoutes');
const { createCourseRouter } = require('./routes/courseRoutes');
const { createTaskRouter } = require('./routes/taskRoutes');
const { createPlanRouter } = require('./routes/planRoutes');
const { createSessionRouter } = require('./routes/sessionRoutes');
const { createStatsRouter } = require('./routes/statsRoutes');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

/**
 * Application factory.
 *
 * `createApp` builds a fully wired Express app from its dependencies
 * (configuration + data repositories). This is **dependency injection**: in
 * production server.js passes Mongoose-backed repositories, while the test
 * suite passes in-memory repositories, so API tests run in milliseconds with
 * no database.
 */
function createApp({ config = defaultConfig, repositories }) {
  if (!repositories) throw new Error('createApp requires repositories');

  const app = express();
  const { controllers, authenticate } = buildContainer({ config, repositories });
  const isTest = config.env === 'test';

  // Render/Vercel sit behind a proxy; needed for correct client IPs in rate limiting
  app.set('trust proxy', 1);

  // --- Security & parsing middleware (NFR-2) ---
  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        // Allow same-origin / server-to-server requests (no Origin header)
        if (!origin || config.clientOrigins.includes(origin)) return callback(null, true);
        return callback(null, false);
      },
    })
  );
  app.use(express.json({ limit: '100kb' }));
  if (config.env === 'development') app.use(morgan('dev'));

  // --- Health check (used by Render and the keep-alive ping) ---
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'studysync-api', time: new Date().toISOString() });
  });

  // --- Feature routes ---
  app.use(
    '/api/auth',
    createAuthRouter({ controller: controllers.auth, authenticate, enableRateLimit: !isTest })
  );
  app.use('/api/courses', createCourseRouter({ controller: controllers.courses, authenticate }));
  app.use('/api/tasks', createTaskRouter({ controller: controllers.tasks, authenticate }));
  app.use('/api/plan', createPlanRouter({ controller: controllers.plan, authenticate }));
  app.use('/api/sessions', createSessionRouter({ controller: controllers.sessions, authenticate }));
  app.use('/api/stats', createStatsRouter({ controller: controllers.stats, authenticate }));

  // --- Error handling (must be registered last) ---
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
