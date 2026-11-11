/**
 * Process entry point: load config, connect to MongoDB, start HTTP server.
 * All app wiring lives in app.js so it can be tested without this file.
 */
const { config, assertProductionConfig } = require('./config/env');
const { connectDatabase } = require('./config/db');
const { createApp } = require('./app');
const { createMongooseRepositories } = require('./repositories');

async function start() {
  try {
    assertProductionConfig(config);
    await connectDatabase(config.mongoUri);

    const app = createApp({ config, repositories: createMongooseRepositories() });
    app.listen(config.port, () => {
      console.log(`StudySync API listening on port ${config.port} (${config.env})`);
    });
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
}

start();
