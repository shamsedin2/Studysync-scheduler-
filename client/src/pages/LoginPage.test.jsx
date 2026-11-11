import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import LoginPage from './LoginPage';
import { AuthProvider } from '../context/AuthContext';
import { ApiError } from '../api/client';
import { authApi } from '../api/authApi';

vi.mock('../api/authApi', () => ({
  authApi: { login: vi.fn(), register: vi.fn(), me: vi.fn() },
}));

function renderLogin() {
  return render(
    <MemoryRouter
      initialEntries={['/login']}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/dashboard" element={<h1>Dashboard page</h1>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('LoginPage (SSS-2)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows field errors and does not call the API when empty', async () => {
    renderLogin();
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(screen.getByText('Enter your email')).toBeInTheDocument();
    expect(screen.getByText('Enter your password')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
    expect(authApi.login).not.toHaveBeenCalled();
  });

  it('logs in, stores the token and opens the dashboard', async () => {
    authApi.login.mockResolvedValue({ token: 'jwt-123', user: { id: '1', name: 'Sam' } });
    renderLogin();

    await userEvent.type(screen.getByLabelText('Email'), 'sam@school.edu');
    await userEvent.type(screen.getByLabelText('Password'), 'secret-pass');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('heading', { name: 'Dashboard page' })).toBeInTheDocument();
    expect(authApi.login).toHaveBeenCalledWith({ email: 'sam@school.edu', password: 'secret-pass' });
    expect(localStorage.getItem('studysync.token')).toBe('jwt-123');
  });

  it('shows the generic server error for bad credentials', async () => {
    authApi.login.mockRejectedValue(new ApiError('Invalid email or password', { status: 401 }));
    renderLogin();

    await userEvent.type(screen.getByLabelText('Email'), 'sam@school.edu');
    await userEvent.type(screen.getByLabelText('Password'), 'wrong-pass');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  });
});
