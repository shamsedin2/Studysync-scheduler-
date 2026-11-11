const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');

const { config: defaultConfig } = require('./config/env');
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
function createApp({ config = defaultConfig } = {}) {
  const app = express();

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

  // --- Error handling (must be registered last) ---
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
