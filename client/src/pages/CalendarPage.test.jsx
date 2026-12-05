import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import CalendarPage from './CalendarPage';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { coursesApi } from '../api/coursesApi';
import { tasksApi } from '../api/tasksApi';
import { planApi } from '../api/planApi';
import { ApiError } from '../api/client';
import { toDayKey } from '../utils/dates';

/**
 * Integration test for the weekly calendar (SSS-6): plan (SSS-5) + tasks
 * (SSS-4) + courses (SSS-3) combined on one screen. Only HTTP is mocked.
 */
vi.mock('../api/coursesApi', () => ({ coursesApi: { list: vi.fn() } }));
vi.mock('../api/tasksApi', () => ({ tasksApi: { list: vi.fn() } }));
vi.mock('../api/planApi', () => ({ planApi: { get: vi.fn() } }));
vi.mock('../api/authApi', () => ({ authApi: { me: vi.fn(), updateMe: vi.fn() } }));

const today = new Date();
today.setHours(18, 0, 0, 0);
const course = { id: 'c1', name: 'Biology', color: '#1f9e7c', creditHours: 3 };

function planWith(blocks) {
  return {
    strategy: 'deadline',
    hoursPerDay: 3,
    warnings: [],
    totals: { remainingHours: 2 },
    days: [{ date: toDayKey(today), plannedHours: 2, capacityHours: 3, blocks }],
  };
}

function renderPage() {
  return render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider>
        <ToastProvider>
          <CalendarPage />
        </ToastProvider>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('CalendarPage (integration)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    coursesApi.list.mockResolvedValue([course]);
    tasksApi.list.mockResolvedValue([
      {
        id: 't1',
        title: 'Lab report',
        courseId: 'c1',
        priority: 'high',
        completed: false,
        estimatedHours: 2,
        dueDate: today.toISOString(),
      },
    ]);
    planApi.get.mockResolvedValue(planWith([{ taskId: 't1', title: 'Lab report', courseId: 'c1', hours: 2 }]));
  });

  it("puts today's study block and deadline on today's column", async () => {
    renderPage();
    const todayColumn = await screen.findByRole('listitem', { name: /, today$/ });

    expect(within(todayColumn).getByRole('list', { name: 'Study blocks' })).toHaveTextContent('Lab report');
    expect(within(todayColumn).getByRole('list', { name: 'Due' })).toHaveTextContent('Lab report');
    expect(within(todayColumn).getByText('2 h / 3 h')).toBeInTheDocument();
    expect(screen.getByText('Deadline first · up to 3 h a day')).toBeInTheDocument();
  });

  it('shows all seven days and browses to the next week', async () => {
    renderPage();
    const week = await screen.findByRole('list', { name: /^Week of/ });
    expect(within(week).getAllByRole('listitem', { name: /day,/ })).toHaveLength(7);
    expect(screen.getByRole('button', { name: 'This week' })).toBeDisabled();

    const firstCall = planApi.get.mock.calls[0][0].days;
    await userEvent.click(screen.getByRole('button', { name: 'Next week' }));
    expect(screen.getByRole('button', { name: 'This week' })).toBeEnabled();
    // Looking further ahead asks the planner for more days
    expect(planApi.get.mock.calls.at(-1)[0].days).toBeGreaterThan(firstCall);

    await userEvent.click(screen.getByRole('button', { name: 'This week' }));
    expect(await screen.findByRole('listitem', { name: /, today$/ })).toBeInTheDocument();
  });

  it('shows the plan error without breaking the page', async () => {
    planApi.get.mockRejectedValue(new ApiError('The server is unavailable right now.', { status: 503 }));
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('The server is unavailable right now.');
    expect(screen.getByRole('heading', { name: 'Calendar' })).toBeInTheDocument();
  });

  it('points a new student to the courses page', async () => {
    coursesApi.list.mockResolvedValue([]);
    tasksApi.list.mockResolvedValue([]);
    planApi.get.mockResolvedValue(planWith([]));
    renderPage();
    expect(await screen.findByRole('link', { name: 'Add a course' })).toHaveAttribute('href', '/courses');
  });
});
