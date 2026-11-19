import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import App from './App';
import { TOKEN_KEY } from './api/client';
import { authApi } from './api/authApi';
import { coursesApi } from './api/coursesApi';
import { tasksApi } from './api/tasksApi';
import { planApi } from './api/planApi';

/**
 * End-to-end style test of the whole route map with the real providers,
 * guards and layout. Only the HTTP modules are mocked.
 */
vi.mock('./api/authApi', () => ({
  authApi: { login: vi.fn(), register: vi.fn(), me: vi.fn(), updateMe: vi.fn() },
}));
vi.mock('./api/coursesApi', () => ({ coursesApi: { list: vi.fn(), create: vi.fn() } }));
vi.mock('./api/tasksApi', () => ({ tasksApi: { list: vi.fn(), create: vi.fn(), setCompleted: vi.fn() } }));
vi.mock('./api/planApi', () => ({ planApi: { get: vi.fn() } }));

const emptyPlan = { strategy: 'balanced', hoursPerDay: 4, warnings: [], totals: { remainingHours: 0 }, days: [] };

function renderApp(path) {
  return render(
    <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <App />
    </MemoryRouter>
  );
}

function signedIn(user = { id: 'u1', name: 'Sam Student', email: 'sam@school.edu' }) {
  localStorage.setItem(TOKEN_KEY, 'jwt-1');
  authApi.me.mockResolvedValue(user);
}

describe('App routes', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    coursesApi.list.mockResolvedValue([]);
    tasksApi.list.mockResolvedValue([]);
    planApi.get.mockResolvedValue(emptyPlan);
  });

  it('shows the landing page to visitors', () => {
    renderApp('/');
    expect(
      screen.getByRole('heading', { name: 'Turn a pile of deadlines into a plan for the week.' })
    ).toBeInTheDocument();
  });

  it('shows a 404 page for unknown routes', () => {
    renderApp('/no-such-page');
    expect(screen.getByRole('heading', { name: 'This page is not on the schedule' })).toBeInTheDocument();
  });

  it('redirects /home to the landing page', () => {
    renderApp('/home');
    expect(screen.getByRole('heading', { name: /pile of deadlines/ })).toBeInTheDocument();
  });

  it.each(['/dashboard', '/courses', '/tasks', '/calendar', '/focus', '/progress'])(
    'protects %s: signed-out visitors land on the login page',
    async (path) => {
      renderApp(path);
      expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    }
  );

  it('opens the dashboard inside the app shell for a signed-in user', async () => {
    signedIn();
    renderApp('/dashboard');

    expect(await screen.findByText('Two quick steps and your planner is ready.')).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(nav).getAllByRole('link')).toHaveLength(6);
    expect(screen.getByText('sam@school.edu')).toBeInTheDocument();
    expect(screen.getByText('SS')).toBeInTheDocument(); // avatar initials
  });

  it('navigates between pages from the sidebar', async () => {
    signedIn();
    renderApp('/dashboard');
    await screen.findByRole('navigation', { name: 'Main' });

    await userEvent.click(screen.getByRole('link', { name: 'Courses' }));
    expect(await screen.findByRole('heading', { name: 'Courses', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Courses' })).toHaveAttribute('aria-current', 'page');
  });

  it('sends signed-in users away from /login', async () => {
    signedIn();
    renderApp('/login');
    expect(await screen.findByRole('navigation', { name: 'Main' })).toBeInTheDocument();
  });

  it('logs out from the sidebar and returns to the login page', async () => {
    signedIn();
    renderApp('/dashboard');

    await userEvent.click(await screen.findByRole('button', { name: 'Log out' }));
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it('opens and closes the mobile menu', async () => {
    signedIn();
    renderApp('/dashboard');
    const toggle = await screen.findByRole('button', { name: 'Open menu' });

    await userEvent.click(toggle);
    expect(screen.getByRole('button', { name: 'Close menu' })).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Close menu' }));
    expect(screen.getByRole('button', { name: 'Open menu' })).toHaveAttribute('aria-expanded', 'false');
  });
});
