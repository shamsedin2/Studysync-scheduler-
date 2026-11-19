import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { AuthProvider, useAuth } from './AuthContext';
import { authApi } from '../api/authApi';
import * as client from '../api/client';

vi.mock('../api/authApi', () => ({
  authApi: { login: vi.fn(), register: vi.fn(), me: vi.fn(), updateMe: vi.fn() },
}));

// Keep the real client module, but record the 401 handler AuthContext registers
vi.mock('../api/client', async (importOriginal) => {
  const real = await importOriginal();
  return { ...real, onUnauthorized: vi.fn(real.onUnauthorized) };
});

/** Renders the provider and gives the test direct access to the context value. */
function setup() {
  const ref = { current: null };
  function Probe() {
    ref.current = useAuth();
    return <p data-testid="status">{ref.current.status}</p>;
  }
  render(
    <AuthProvider>
      <Probe />
    </AuthProvider>
  );
  return ref;
}

const status = () => screen.getByTestId('status').textContent;
const session = { token: 'jwt-1', user: { id: 'u1', name: 'Sam' } };

describe('AuthContext (global auth state)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('starts anonymous without a saved token and does not call the API', () => {
    setup();
    expect(status()).toBe('anonymous');
    expect(authApi.me).not.toHaveBeenCalled();
  });

  it('login saves the token and exposes the user', async () => {
    authApi.login.mockResolvedValue(session);
    const auth = setup();
    await act(() => auth.current.login({ email: 'a@b.co', password: 'x' }));

    expect(status()).toBe('authenticated');
    expect(auth.current.isAuthenticated).toBe(true);
    expect(auth.current.user).toEqual(session.user);
    expect(localStorage.getItem(client.TOKEN_KEY)).toBe('jwt-1');
  });

  it('a failed login stays anonymous and rethrows for the form to show', async () => {
    authApi.login.mockRejectedValue(new client.ApiError('Invalid email or password', { status: 401 }));
    const auth = setup();

    await expect(act(() => auth.current.login({ email: 'a@b.co', password: 'bad' }))).rejects.toThrow(
      'Invalid email or password'
    );
    expect(status()).toBe('anonymous');
    expect(localStorage.getItem(client.TOKEN_KEY)).toBeNull();
  });

  it('logout removes the token and the user', async () => {
    authApi.login.mockResolvedValue(session);
    const auth = setup();
    await act(() => auth.current.login({ email: 'a@b.co', password: 'x' }));

    act(() => auth.current.logout());
    expect(status()).toBe('anonymous');
    expect(auth.current.user).toBeNull();
    expect(localStorage.getItem(client.TOKEN_KEY)).toBeNull();
  });

  it('a 401 from any later API call logs the user out', async () => {
    authApi.login.mockResolvedValue(session);
    const auth = setup();
    await act(() => auth.current.login({ email: 'a@b.co', password: 'x' }));

    const handler = client.onUnauthorized.mock.calls.at(-1)[0];
    act(() => handler());
    expect(status()).toBe('anonymous');
    expect(localStorage.getItem(client.TOKEN_KEY)).toBeNull();
  });

  it('updateProfile replaces the user so every page sees the new settings', async () => {
    authApi.login.mockResolvedValue(session);
    authApi.updateMe.mockResolvedValue({ ...session.user, availableHoursPerDay: 6 });
    const auth = setup();
    await act(() => auth.current.login({ email: 'a@b.co', password: 'x' }));

    await act(() => auth.current.updateProfile({ availableHoursPerDay: 6 }));
    expect(authApi.updateMe).toHaveBeenCalledWith({ availableHoursPerDay: 6 });
    expect(auth.current.user.availableHoursPerDay).toBe(6);
  });

  it('useAuth outside the provider fails with a clear message', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    function Broken() {
      useAuth();
      return null;
    }
    expect(() => render(<Broken />)).toThrow('useAuth must be used inside <AuthProvider>');
    spy.mockRestore();
  });
});
