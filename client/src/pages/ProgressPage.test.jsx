import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import ProgressPage from './ProgressPage';
import { statsApi } from '../api/statsApi';
import { ApiError } from '../api/client';

vi.mock('../api/statsApi', () => ({ statsApi: { get: vi.fn() } }));

const renderPage = () =>
  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ProgressPage />
    </MemoryRouter>
  );

function stats(overrides = {}) {
  return {
    daily: [
      { date: '2026-11-18', minutes: 50, tasksCompleted: 1 },
      { date: '2026-11-19', minutes: 25, tasksCompleted: 0 },
    ],
    totals: {
      focusMinutesThisWeek: 75,
      focusMinutesLastWeek: 45,
      tasksCompletedThisWeek: 1,
      tasksCompletedLastWeek: 3,
      streakDays: 2,
      openTasks: 4,
      openHours: 9,
      focusMinutesAllTime: 300,
      ...overrides.totals,
    },
    courses: overrides.courses ?? [
      { courseId: 'c1', name: 'Biology', color: '#1f9e7c', tasksTotal: 4, tasksDone: 1, estimatedHours: 8, focusMinutes: 120 },
    ],
  };
}

describe('ProgressPage (SSS-10)', () => {
  beforeEach(() => vi.resetAllMocks());

  it('shows weekly totals with the change since last week', async () => {
    statsApi.get.mockResolvedValue(stats());
    renderPage();

    expect(await screen.findByText('5 h focused in total · 4 open tasks left')).toBeInTheDocument();
    expect(screen.getByText('1 h 15 min')).toBeInTheDocument();
    expect(screen.getByText(/30 min more than last week/)).toBeInTheDocument();
    expect(screen.getByText(/less than last week/)).toBeInTheDocument();
    expect(screen.getByText('2 days')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Biology tasks done' })).toBeInTheDocument();
  });

  it('wording for a first week with no activity', async () => {
    statsApi.get.mockResolvedValue(
      stats({
        totals: {
          focusMinutesThisWeek: 0,
          focusMinutesLastWeek: 0,
          tasksCompletedThisWeek: 0,
          tasksCompletedLastWeek: 0,
          streakDays: 0,
        },
        courses: [],
      })
    );
    renderPage();
    expect(await screen.findAllByText('No activity last week')).toHaveLength(2);
    expect(screen.getByRole('link', { name: 'Add a course' })).toBeInTheDocument();
  });

  it('switches to the 30-day range', async () => {
    statsApi.get.mockResolvedValue(stats());
    renderPage();
    await screen.findByText('Focus time per day');

    await userEvent.click(screen.getByRole('button', { name: '30 days' }));
    expect(statsApi.get).toHaveBeenLastCalledWith({ days: 30 });
    expect(screen.getByRole('button', { name: '30 days' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('shows an error with "Try again" that reloads', async () => {
    statsApi.get
      .mockRejectedValueOnce(new ApiError('The server is unavailable right now.', { status: 503 }))
      .mockResolvedValueOnce(stats());
    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('The server is unavailable right now.');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Focus time per day')).toBeInTheDocument();
  });
});
