/**
 * Local demo server — runs the real API with in-memory repositories.
 *
 *   npm run dev:memory
 *
 * Useful for trying the app or developing the frontend without a MongoDB
 * Atlas account. Data is lost when the process stops. Never used in production.
 */
const { config } = require('./config/env');
const { createApp } = require('./app');
const { createInMemoryRepositories } = require('./repositories');

const demoConfig = {
  ...config,
  env: 'development',
  jwtSecret: config.jwtSecret || 'local-demo-secret-not-for-production',
};

const app = createApp({ config: demoConfig, repositories: createInMemoryRepositories() });
app.listen(demoConfig.port, () => {
  console.log(`StudySync API (in-memory demo) listening on http://localhost:${demoConfig.port}`);
  console.log('Data is kept in memory and is lost when the server stops.');
});
