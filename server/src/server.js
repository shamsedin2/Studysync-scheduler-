/**
 * Process entry point: load config, connect to MongoDB, start HTTP server.
 * All app wiring lives in app.js so it can be tested without this file.
 */
const mongoose = require('mongoose');
const { config, assertProductionConfig } = require('./config/env');
const { connectDatabase, disconnectDatabase } = require('./config/db');
const { createApp } = require('./app');
const { createMongooseRepositories } = require('./repositories');

/** Reported by GET /api/health — readyState 1 means connected. */
const healthCheck = async () => ({
  database: mongoose.connection.readyState === 1 ? 'up' : 'down',
});

async function start() {
  try {
    assertProductionConfig(config);
    await connectDatabase(config.mongoUri);

    const app = createApp({ config, repositories: createMongooseRepositories(), healthCheck });
    const server = app.listen(config.port, () => {
      console.log(`StudySync API listening on port ${config.port} (${config.env})`);
    });

    // Render sends SIGTERM before replacing an instance during a deploy:
    // finish in-flight requests, close the DB connection, then exit.
    const shutdown = (signal) => {
      console.log(`${signal} received, shutting down gracefully`);
      server.close(async () => {
        await disconnectDatabase();
        process.exit(0);
      });
      setTimeout(() => process.exit(1), 10_000).unref();
    };
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
}

// Last-resort logging so a crash always leaves a trace in the Render logs
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection:', reason);
});
process.on('uncaughtException', (error) => {
  console.error('Uncaught exception, exiting:', error);
  process.exit(1);
});

start();
