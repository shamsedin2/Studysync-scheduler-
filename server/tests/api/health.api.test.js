const request = require('supertest');
const { createApp } = require('../../src/app');
const { createInMemoryRepositories } = require('../../src/repositories');
const { testConfig } = require('../helpers/testApp');

const appWith = (healthCheck) =>
  request(createApp({ config: testConfig, repositories: createInMemoryRepositories(), healthCheck }));

describe('Monitoring: health check and request ids', () => {
  it('200 with version, uptime and dependency checks when everything is up', async () => {
    const res = await appWith(async () => ({ database: 'up' })).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      status: 'ok',
      service: 'studysync-api',
      checks: { database: 'up' },
      version: expect.any(String),
      uptimeSeconds: expect.any(Number),
    });
  });

  it('503 "degraded" when the database is down, so uptime monitors alert', async () => {
    const res = await appWith(async () => ({ database: 'down' })).get('/api/health');
    expect(res.status).toBe(503);
    expect(res.body.status).toBe('degraded');
  });

  it('503 when the health check itself throws', async () => {
    const res = await appWith(async () => {
      throw new Error('boom');
    }).get('/api/health');
    expect(res.status).toBe(503);
    expect(res.body.checks).toEqual({ database: 'down' });
  });

  it('is healthy with no dependencies to check (tests, demo server)', async () => {
    expect((await appWith(undefined).get('/api/health')).status).toBe(200);
  });

  it('tags every response with an X-Request-Id, reusing a sane incoming id', async () => {
    const api = appWith();
    const generated = await api.get('/api/health');
    expect(generated.headers['x-request-id']).toMatch(/^[\w-]{8}$/);

    const reused = await api.get('/api/health').set('X-Request-Id', 'trace-123456');
    expect(reused.headers['x-request-id']).toBe('trace-123456');

    const rejected = await api.get('/api/health').set('X-Request-Id', '<script>');
    expect(rejected.headers['x-request-id']).not.toBe('<script>');
  });
});
