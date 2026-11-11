const request = require('supertest');
const { createApp } = require('../../src/app');
const { createInMemoryRepositories } = require('../../src/repositories');

const testConfig = {
  env: 'test',
  port: 0,
  mongoUri: '',
  jwtSecret: 'test-secret-do-not-use-in-production',
  jwtExpiresIn: '7d',
  clientOrigins: ['http://localhost:5173'],
  bcryptRounds: 4, // fast hashing for tests
};

/** Fresh app + empty in-memory database for every test file / test. */
function buildTestApp() {
  const repositories = createInMemoryRepositories();
  const app = createApp({ config: testConfig, repositories });
  return { app, repositories, api: request(app) };
}

const validUser = {
  name: 'Sam Student',
  email: 'sam@student.edu',
  password: 'correct-horse-9',
};

/** Registers a user and returns its token + auth header for protected routes. */
async function registerAndLogin(api, overrides = {}) {
  const user = { ...validUser, ...overrides };
  const res = await api.post('/api/auth/register').send(user);
  return {
    token: res.body.token,
    user: res.body.user,
    auth: { Authorization: `Bearer ${res.body.token}` },
  };
}

module.exports = { buildTestApp, registerAndLogin, testConfig, validUser };
