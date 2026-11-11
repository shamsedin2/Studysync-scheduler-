import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TaskRow from './TaskRow';

const course = { id: 'c1', name: 'Calculus II', color: '#d9503f' };
const inDays = (d) => new Date(Date.now() + d * 86_400_000).toISOString();
const baseTask = {
  id: 't1',
  title: 'Problem set 7',
  courseId: 'c1',
  type: 'assignment',
  priority: 'high',
  estimatedHours: 2,
  completed: false,
  dueDate: inDays(-2),
};

const renderRow = (props) =>
  render(
    <ul>
      <TaskRow task={baseTask} course={course} onToggle={vi.fn()} {...props} />
    </ul>
  );

describe('TaskRow (SSS-4)', () => {
  it('shows title, course, priority, hours and an overdue label', () => {
    renderRow();
    expect(screen.getByText('Problem set 7')).toBeInTheDocument();
    expect(screen.getByText('Calculus II')).toBeInTheDocument();
    expect(screen.getByText('High priority')).toBeInTheDocument();
    expect(screen.getByText('2 h')).toBeInTheDocument();
    expect(screen.getByText('Overdue by 2 days')).toBeInTheDocument();
  });

  it('marks the task complete through the checkbox', async () => {
    const onToggle = vi.fn().mockResolvedValue({});
    renderRow({ onToggle });
    await userEvent.click(screen.getByRole('checkbox', { name: 'Mark "Problem set 7" as done' }));
    expect(onToggle).toHaveBeenCalledWith(baseTask);
  });

  it('shows "Done" for completed tasks', () => {
    renderRow({ task: { ...baseTask, completed: true } });
    expect(screen.getByText('Done')).toBeInTheDocument();
    expect(screen.getByRole('checkbox')).toBeChecked();
  });

  it('only renders edit/delete buttons when handlers are given', async () => {
    const { unmount } = renderRow();
    expect(screen.queryByRole('button', { name: /Edit/ })).not.toBeInTheDocument();
    unmount();

    const onEdit = vi.fn();
    renderRow({ onEdit, onDelete: vi.fn() });
    await userEvent.click(screen.getByRole('button', { name: 'Edit "Problem set 7"' }));
    expect(onEdit).toHaveBeenCalledWith(baseTask);
  });
});
