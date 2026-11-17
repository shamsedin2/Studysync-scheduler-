import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../../context/AuthContext';
import { ProtectedRoute } from './RouteGuards';
import { ApiError, TOKEN_KEY } from '../../api/client';
import { authApi } from '../../api/authApi';

vi.mock('../../api/authApi', () => ({
  authApi: { login: vi.fn(), register: vi.fn(), me: vi.fn() },
}));

function renderProtected() {
  return render(
    <MemoryRouter
      initialEntries={['/dashboard']}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <AuthProvider>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<h1>Dashboard page</h1>} />
          </Route>
          <Route path="/login" element={<h1>Login page</h1>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('Session restore on page load', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.setItem(TOKEN_KEY, 'saved-token');
  });

  it('opens the page when the saved token is valid', async () => {
    authApi.me.mockResolvedValue({ id: 'u1', name: 'Sam' });
    renderProtected();
    expect(await screen.findByText('Dashboard page')).toBeInTheDocument();
  });

  it('logs out and removes the token when the server says it is invalid (401)', async () => {
    authApi.me.mockRejectedValue(new ApiError('Authentication required', { status: 401 }));
    renderProtected();
    expect(await screen.findByText('Login page')).toBeInTheDocument();
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it('keeps the session when the server is unreachable, and recovers on retry', async () => {
    authApi.me
      .mockRejectedValueOnce(
        new ApiError('Cannot reach the server. Check your connection and try again.')
      )
      .mockResolvedValueOnce({ id: 'u1', name: 'Sam' });
    renderProtected();

    expect(await screen.findByText("Can't reach StudySync right now")).toBeInTheDocument();
    expect(localStorage.getItem(TOKEN_KEY)).toBe('saved-token');

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Dashboard page')).toBeInTheDocument();
  });
});
