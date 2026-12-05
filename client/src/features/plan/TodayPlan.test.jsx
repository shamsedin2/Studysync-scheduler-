import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import TodayPlan, { PlanWarnings } from './TodayPlan';

const courseById = { c1: { id: 'c1', name: 'Calculus', color: '#d9503f' } };
const basePlan = {
  strategy: 'balanced',
  hoursPerDay: 4,
  warnings: [],
  totals: { remainingHours: 3 },
  days: [
    {
      date: '2026-11-19',
      plannedHours: 3,
      capacityHours: 4,
      blocks: [
        { taskId: 't1', title: 'Problem set', courseId: 'c1', hours: 2 },
        { taskId: 't2', title: 'Reading', courseId: 'missing', hours: 1 },
      ],
    },
  ],
};

const renderPlan = (props) =>
  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <TodayPlan plan={basePlan} courseById={courseById} onOpenSettings={vi.fn()} {...props} />
    </MemoryRouter>
  );

describe('TodayPlan (SSS-5)', () => {
  it("lists today's blocks with hours and a Focus link for each task", () => {
    renderPlan();
    expect(screen.getByText('Balanced · up to 4 h a day')).toBeInTheDocument();
    expect(screen.getByText('Problem set')).toBeInTheDocument();
    expect(screen.getByText('Calculus')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Start focusing on Problem set' })).toHaveAttribute(
      'href',
      '/focus?task=t1'
    );
    expect(screen.getByText('3 h planned of 4 h')).toBeInTheDocument();
  });

  it('falls back to "Course" when a block\'s course is unknown', () => {
    renderPlan();
    expect(screen.getByText('Course')).toBeInTheDocument();
  });

  it('says when everything is already covered', () => {
    renderPlan({
      plan: { ...basePlan, totals: { remainingHours: 0 }, days: [{ ...basePlan.days[0], blocks: [] }] },
    });
    expect(screen.getByText('Nothing planned today')).toBeInTheDocument();
    expect(screen.getByText(/All your open work is covered/)).toBeInTheDocument();
  });

  it('says when the remaining work fits on later days', () => {
    renderPlan({ plan: { ...basePlan, days: [{ ...basePlan.days[0], blocks: [] }] } });
    expect(screen.getByText(/fits on later days/)).toBeInTheDocument();
  });

  it('shows the loading and error states', () => {
    const { rerender } = renderPlan({ plan: null, loading: true });
    expect(screen.getByText('Planning your day…')).toBeInTheDocument();
    rerender(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <TodayPlan plan={null} error={new Error('Cannot reach the server.')} courseById={{}} />
      </MemoryRouter>
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Cannot reach the server.');
  });

  it('opens the settings', async () => {
    const onOpenSettings = vi.fn();
    renderPlan({ onOpenSettings });
    await userEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(onOpenSettings).toHaveBeenCalled();
  });
});

describe('PlanWarnings', () => {
  it('renders nothing without warnings', () => {
    const { container } = render(<PlanWarnings warnings={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('names tasks that cannot fit and overdue tasks', () => {
    render(
      <PlanWarnings
        warnings={[
          { kind: 'not-enough-time', title: 'Thesis', shortfallHours: 5 },
          { kind: 'overdue', title: 'Quiz prep' },
        ]}
      />
    );
    expect(screen.getByText(/Thesis \(5 h short\)/)).toBeInTheDocument();
    expect(screen.getByText(/Quiz prep/)).toBeInTheDocument();
  });
});
