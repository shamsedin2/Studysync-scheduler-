import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TOKEN_KEY, http, onUnauthorized } from './client';
import { tasksApi } from './tasksApi';
import { coursesApi } from './coursesApi';

/**
 * Runs the real Axios instance (with our interceptors) against a fake
 * adapter, so we test exactly what the browser would send and how responses
 * are handled, without a server. `reply` returns [status, body].
 */
function fakeServer(reply) {
  const calls = [];
  http.defaults.adapter = async (config) => {
    calls.push(config);
    const [status, data] = reply(config);
    const response = { status, data, headers: {}, config, statusText: String(status) };
    if (status >= 400) {
      const error = new Error(`Request failed with status code ${status}`);
      error.config = config;
      error.response = response;
      throw error;
    }
    return response;
  };
  return calls;
}

const originalAdapter = http.defaults.adapter;

describe('API client interceptors', () => {
  beforeEach(() => onUnauthorized(null));
  afterEach(() => {
    http.defaults.adapter = originalAdapter;
  });

  it('attaches the saved JWT as a Bearer token', async () => {
    localStorage.setItem(TOKEN_KEY, 'jwt-abc');
    const calls = fakeServer(() => [200, { tasks: [] }]);
    await http.get('/tasks');
    expect(calls[0].headers.Authorization).toBe('Bearer jwt-abc');
  });

  it('sends no Authorization header when signed out', async () => {
    const calls = fakeServer(() => [200, {}]);
    await http.get('/health');
    expect(calls[0].headers.Authorization).toBeUndefined();
  });

  it('rejects with a readable ApiError and field details', async () => {
    fakeServer(() => [422, { error: { message: 'Please fix the highlighted fields.', details: { title: 'Required' } } }]);
    await expect(http.post('/tasks', {})).rejects.toMatchObject({
      name: 'ApiError',
      status: 422,
      details: { title: 'Required' },
    });
  });

  it('tells the auth layer when a protected request returns 401', async () => {
    const handler = vi.fn();
    onUnauthorized(handler);
    fakeServer(() => [401, { error: { message: 'Your session has expired. Please log in again.' } }]);

    await expect(http.get('/tasks')).rejects.toMatchObject({ status: 401 });
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it.each(['/auth/login', '/auth/register'])(
    'does not log the user out for a 401 from %s (that is just a wrong password)',
    async (url) => {
      const handler = vi.fn();
      onUnauthorized(handler);
      fakeServer(() => [401, { error: { message: 'Invalid email or password' } }]);
      await expect(http.post(url, {})).rejects.toMatchObject({ message: 'Invalid email or password' });
      expect(handler).not.toHaveBeenCalled();
    }
  );

  it('does not log out on other errors such as 404 or 500', async () => {
    const handler = vi.fn();
    onUnauthorized(handler);
    fakeServer(() => [404, { error: { message: 'Task not found' } }]);
    await expect(http.get('/tasks/x')).rejects.toMatchObject({ status: 404 });
    fakeServer(() => [500, { error: { message: 'Something went wrong.', requestId: 'r1' } }]);
    await expect(http.get('/tasks')).rejects.toMatchObject({ message: 'Something went wrong. (ref r1)' });
    expect(handler).not.toHaveBeenCalled();
  });
});

describe('endpoint modules', () => {
  afterEach(() => {
    http.defaults.adapter = originalAdapter;
  });

  it('tasksApi builds the right requests and unwraps the response', async () => {
    const calls = fakeServer((config) => {
      if (config.method === 'get') return [200, { tasks: [{ id: 't1' }] }];
      if (config.method === 'delete') return [204, null];
      return [200, { task: { id: 't1', completed: true } }];
    });

    expect(await tasksApi.list({ courseId: 'c1', status: 'open' })).toEqual([{ id: 't1' }]);
    expect(await tasksApi.setCompleted('t1', true)).toEqual({ id: 't1', completed: true });
    await tasksApi.remove('t1');

    expect(calls.map((c) => `${c.method.toUpperCase()} ${c.url}`)).toEqual([
      'GET /tasks',
      'PATCH /tasks/t1/complete',
      'DELETE /tasks/t1',
    ]);
    expect(calls[0].params).toMatchObject({ courseId: 'c1', status: 'open' });
    expect(JSON.parse(calls[1].data)).toEqual({ completed: true });
  });

  it('coursesApi lists courses', async () => {
    fakeServer(() => [200, { courses: [{ id: 'c1', name: 'Bio' }] }]);
    expect(await coursesApi.list()).toEqual([{ id: 'c1', name: 'Bio' }]);
  });
});
