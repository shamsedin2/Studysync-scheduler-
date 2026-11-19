import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import FocusPage from './FocusPage';
import { ToastProvider } from '../context/ToastContext';
import { coursesApi } from '../api/coursesApi';
import { tasksApi } from '../api/tasksApi';
import { sessionsApi } from '../api/sessionsApi';
import { ApiError } from '../api/client';

/**
 * Focus page (SSS-8) wired to the real timer state machine, hooks and toasts.
 * The clock is faked so a "2-minute" session takes no real time.
 */
vi.mock('../api/coursesApi', () => ({ coursesApi: { list: vi.fn() } }));
vi.mock('../api/tasksApi', () => ({ tasksApi: { list: vi.fn() } }));
vi.mock('../api/sessionsApi', () => ({ sessionsApi: { list: vi.fn(), create: vi.fn() } }));

const course = { id: 'c1', name: 'Chemistry', color: '#d9503f' };
const task = {
  id: 't1',
  title: 'Stoichiometry worksheet',
  courseId: 'c1',
  priority: 'medium',
  completed: false,
  estimatedHours: 2,
  dueDate: new Date(Date.now() + 2 * 86_400_000).toISOString(),
};

function renderPage(url = '/focus?task=t1') {
  return render(
    <MemoryRouter initialEntries={[url]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ToastProvider>
        <FocusPage />
      </ToastProvider>
    </MemoryRouter>
  );
}

describe('FocusPage (SSS-8)', () => {
  let user;
  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    coursesApi.list.mockResolvedValue([course]);
    tasksApi.list.mockResolvedValue([task]);
    sessionsApi.list.mockResolvedValue([]);
  });
  afterEach(() => vi.useRealTimers());

  it('preselects the task from the link on the study plan', async () => {
    renderPage();
    expect(await screen.findByRole('option', { name: 'Stoichiometry worksheet' })).toBeInTheDocument();
    expect(screen.getByLabelText('Working on')).toHaveValue('t1');
    expect(screen.getByRole('timer')).toHaveTextContent('25:00');
  });

  it('runs, pauses and resumes the countdown', async () => {
    renderPage();
    await screen.findByRole('option', { name: 'Stoichiometry worksheet' });

    await user.click(screen.getByRole('button', { name: 'Start focus' }));
    expect(screen.getByLabelText('Working on')).toBeDisabled();
    await act(async () => vi.advanceTimersByTime(60_000));
    expect(screen.getByRole('timer')).toHaveTextContent('24:00');

    await user.click(screen.getByRole('button', { name: 'Pause' }));
    await act(async () => vi.advanceTimersByTime(120_000));
    expect(screen.getByRole('timer')).toHaveTextContent('24:00');
    expect(screen.getByText('Paused')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Resume' }));
    expect(screen.getByText('Running')).toBeInTheDocument();
  });

  it('"Finish & log" saves the minutes against the task and confirms', async () => {
    sessionsApi.create.mockImplementation(async (data) => ({ id: 's1', startedAt: new Date().toISOString(), ...data }));
    renderPage();
    await screen.findByRole('option', { name: 'Stoichiometry worksheet' });

    await user.click(screen.getByRole('button', { name: 'Start focus' }));
    await act(async () => vi.advanceTimersByTime(2 * 60_000));
    await user.click(screen.getByRole('button', { name: 'Finish & log' }));

    expect(sessionsApi.create).toHaveBeenCalledWith({ taskId: 't1', minutes: 2 });
    expect(await screen.findByText('Logged 2 min on "Stoichiometry worksheet"')).toBeInTheDocument();
  });

  it('tells the user when a session could not be saved', async () => {
    sessionsApi.create.mockRejectedValue(new ApiError('Cannot reach the server.'));
    renderPage();
    await screen.findByRole('option', { name: 'Stoichiometry worksheet' });

    await user.click(screen.getByRole('button', { name: 'Start focus' }));
    await act(async () => vi.advanceTimersByTime(3 * 60_000));
    await user.click(screen.getByRole('button', { name: 'Finish & log' }));

    expect(await screen.findByText('Could not save this session: Cannot reach the server.')).toBeInTheDocument();
  });

  it('reset returns the timer to the start without logging', async () => {
    renderPage();
    await screen.findByRole('option', { name: 'Stoichiometry worksheet' });

    await user.click(screen.getByRole('button', { name: 'Start focus' }));
    await act(async () => vi.advanceTimersByTime(90_000));
    await user.click(screen.getByRole('button', { name: 'Reset' }));

    expect(screen.getByRole('timer')).toHaveTextContent('25:00');
    expect(sessionsApi.create).not.toHaveBeenCalled();
  });
});
