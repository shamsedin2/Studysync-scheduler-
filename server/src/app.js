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
const requestId = require('./middleware/requestId');
const { version } = require('../package.json');

/**
 * Application factory.
 *
 * `createApp` builds a fully wired Express app from its dependencies
 * (configuration + data repositories). This is **dependency injection**: in
 * production server.js passes Mongoose-backed repositories, while the test
 * suite passes in-memory repositories, so API tests run in milliseconds with
 * no database.
 *
 * `healthCheck` is an optional async function reporting dependencies, e.g.
 * `{ database: 'up' }`. server.js passes one that checks MongoDB.
 */
function createApp({ config = defaultConfig, repositories, healthCheck = async () => ({}) }) {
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
  app.use(requestId);
  app.use(express.json({ limit: '100kb' }));

  // --- Request logging (basic monitoring) ---
  // Development: colourful one-liners. Production: one line per request with
  // status, duration and request id, readable in Render's log stream. Health
  // checks are skipped so the uptime monitor does not flood the logs.
  morgan.token('id', (req) => req.id);
  if (config.env === 'development') app.use(morgan('dev'));
  if (config.env === 'production') {
    app.use(
      morgan(':date[iso] :id :method :url :status :response-time ms', {
        skip: (req) => req.path === '/api/health',
      })
    );
  }

  // --- Health check (Render health check + GitHub Actions uptime monitor) ---
  // 200 when every dependency is up, 503 otherwise, so monitors can alert.
  app.get('/api/health', async (_req, res) => {
    let checks;
    try {
      checks = await healthCheck();
    } catch {
      checks = { database: 'down' };
    }
    const healthy = Object.values(checks).every((state) => state === 'up');
    res.status(healthy ? 200 : 503).json({
      status: healthy ? 'ok' : 'degraded',
      service: 'studysync-api',
      version,
      // Render sets RENDER_GIT_COMMIT; the CD smoke test waits for this to
      // equal the commit it just deployed (.github/workflows/ci.yml)
      commit: process.env.RENDER_GIT_COMMIT || 'local',
      uptimeSeconds: Math.round(process.uptime()),
      checks,
      time: new Date().toISOString(),
    });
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
