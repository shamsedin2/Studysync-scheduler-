import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import FocusChart from './FocusChart';

const daily = [
  { date: '2026-11-17', minutes: 0, tasksCompleted: 0 },
  { date: '2026-11-18', minutes: 95, tasksCompleted: 2 },
  { date: '2026-11-19', minutes: 25, tasksCompleted: 1 },
];

describe('FocusChart (SSS-10)', () => {
  it('describes the chart for screen readers and labels each day', () => {
    render(<FocusChart daily={daily} />);
    expect(
      screen.getByRole('img', { name: /Focus minutes per day for the last 3 days/ })
    ).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /November 18: 1 h 35 min/ })).toBeInTheDocument();
  });

  it('labels the busiest day directly and marks today', () => {
    const { container } = render(<FocusChart daily={daily} />);
    expect(container.querySelector('.chart-value').textContent).toBe('1 h 35 min');
    expect(container.querySelector('.chart-tick.is-today').textContent).toBe('Today');
  });

  it('shows a tooltip on keyboard focus and hides it on blur', () => {
    render(<FocusChart daily={daily} />);
    const day = screen.getByRole('img', { name: /November 18/ });

    fireEvent.focus(day);
    expect(screen.getByText('2 tasks completed')).toBeInTheDocument();
    fireEvent.blur(day);
    expect(screen.queryByText('2 tasks completed')).not.toBeInTheDocument();
  });

  it('uses the singular for one completed task', () => {
    render(<FocusChart daily={daily} />);
    fireEvent.focus(screen.getByRole('img', { name: /November 19/ }));
    expect(screen.getByText('1 task completed')).toBeInTheDocument();
  });

  it('offers the same numbers as a table', () => {
    render(<FocusChart daily={daily} />);
    expect(screen.getByText('Show as table')).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(daily.length + 1);
  });

  it('draws no bars and does not crash when there is no focus time', () => {
    const { container } = render(
      <FocusChart daily={daily.map((d) => ({ ...d, minutes: 0, tasksCompleted: 0 }))} />
    );
    expect(container.querySelectorAll('.chart-bar')).toHaveLength(0);
    expect(container.querySelector('.chart-value')).toBeNull();
  });
});
