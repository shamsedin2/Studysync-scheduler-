import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import RegisterPage from './RegisterPage';
import { AuthProvider } from '../context/AuthContext';
import { ApiError, TOKEN_KEY } from '../api/client';
import { authApi } from '../api/authApi';

vi.mock('../api/authApi', () => ({
  authApi: { login: vi.fn(), register: vi.fn(), me: vi.fn() },
}));

function renderRegister() {
  return render(
    <MemoryRouter
      initialEntries={['/register']}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <AuthProvider>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/dashboard" element={<h1>Dashboard page</h1>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

async function fill({
  name = 'Sam Student',
  email = 'sam@school.edu',
  password = 'studysync2026',
  confirm = password,
} = {}) {
  if (name) await userEvent.type(screen.getByLabelText('Your name'), name);
  if (email) await userEvent.type(screen.getByLabelText('Email'), email);
  if (password) await userEvent.type(screen.getByLabelText('Password'), password);
  if (confirm) await userEvent.type(screen.getByLabelText('Confirm password'), confirm);
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
}

describe('RegisterPage (SSS-1)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('validates every field before calling the API', async () => {
    renderRegister();
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));

    expect(screen.getByText('Enter your name')).toBeInTheDocument();
    expect(screen.getByText('Enter your email')).toBeInTheDocument();
    expect(screen.getByText('Create a password')).toBeInTheDocument();
    expect(authApi.register).not.toHaveBeenCalled();
  });

  it('rejects a password shorter than 8 characters', async () => {
    renderRegister();
    await fill({ password: 'short' });
    expect(screen.getByText('Password must be at least 8 characters')).toBeInTheDocument();
    expect(authApi.register).not.toHaveBeenCalled();
  });

  it('flags a confirmation that does not match', async () => {
    renderRegister();
    await fill({ confirm: 'different123' });
    expect(screen.getByText('Passwords do not match')).toBeInTheDocument();
    expect(authApi.register).not.toHaveBeenCalled();
  });

  it('flags an invalid email', async () => {
    renderRegister();
    await fill({ email: 'not-an-email' });
    expect(screen.getByText('Enter a valid email address')).toBeInTheDocument();
  });

  it('creates the account, saves the token and opens the dashboard', async () => {
    authApi.register.mockResolvedValue({ token: 'jwt-new', user: { id: 'u1', name: 'Sam Student' } });
    renderRegister();
    await fill({ name: '  Sam Student  ', email: '  sam@school.edu ' });

    expect(await screen.findByRole('heading', { name: 'Dashboard page' })).toBeInTheDocument();
    expect(authApi.register).toHaveBeenCalledWith({
      name: 'Sam Student',
      email: 'sam@school.edu',
      password: 'studysync2026',
    });
    expect(localStorage.getItem(TOKEN_KEY)).toBe('jwt-new');
  });

  it('shows "already exists" next to the email for a duplicate account (409)', async () => {
    authApi.register.mockRejectedValue(
      new ApiError('An account with this email already exists', { status: 409 })
    );
    renderRegister();
    await fill();

    expect(await screen.findByText('An account with this email already exists')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it('maps server field errors (422) onto the form', async () => {
    authApi.register.mockRejectedValue(
      new ApiError('Please fix the highlighted fields.', {
        status: 422,
        details: { name: 'Name must be between 1 and 60 characters' },
      })
    );
    renderRegister();
    await fill();
    expect(await screen.findByText('Name must be between 1 and 60 characters')).toBeInTheDocument();
  });

  it('shows a general error when the server fails, and lets the user try again', async () => {
    authApi.register.mockRejectedValue(
      new ApiError('The server is unavailable right now. Try again in a minute.', { status: 503 })
    );
    renderRegister();
    await fill();
    expect(await screen.findByRole('alert')).toHaveTextContent('The server is unavailable right now.');
    expect(screen.getByRole('button', { name: 'Create account' })).toBeEnabled();
  });
});
