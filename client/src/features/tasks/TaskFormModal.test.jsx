import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TaskFormModal from './TaskFormModal';
import { ApiError } from '../../api/client';

const courses = [
  { id: 'c1', name: 'Calculus' },
  { id: 'c2', name: 'History' },
];

function renderModal(props = {}) {
  const onSave = props.onSave || vi.fn().mockResolvedValue({});
  const onClose = vi.fn();
  render(<TaskFormModal courses={courses} onSave={onSave} onClose={onClose} {...props} />);
  return { onSave, onClose };
}

describe('TaskFormModal (SSS-4)', () => {
  it('sends a complete, typed task and converts the due date to UTC', async () => {
    const { onSave, onClose } = renderModal();
    await userEvent.type(screen.getByLabelText('Title'), '  Problem set 4 ');
    await userEvent.selectOptions(screen.getByLabelText('Course'), 'c2');
    await userEvent.click(screen.getByLabelText('Exam'));
    await userEvent.click(screen.getByLabelText('High'));
    await userEvent.clear(screen.getByLabelText(/Estimated hours/));
    await userEvent.type(screen.getByLabelText(/Estimated hours/), '3.5');
    await userEvent.click(screen.getByRole('button', { name: 'Add task' }));

    const saved = onSave.mock.calls[0][0];
    expect(saved).toMatchObject({
      title: 'Problem set 4',
      courseId: 'c2',
      type: 'exam',
      priority: 'high',
      estimatedHours: 3.5,
      notes: '',
    });
    expect(saved.dueDate).toMatch(/^\d{4}-\d{2}-\d{2}T.*Z$/);
    expect(onClose).toHaveBeenCalled();
  });

  it('uses the course passed in as the default', async () => {
    const { onSave } = renderModal({ defaultCourseId: 'c2' });
    await userEvent.type(screen.getByLabelText('Title'), 'Read chapter 2');
    await userEvent.click(screen.getByRole('button', { name: 'Add task' }));
    expect(onSave.mock.calls[0][0].courseId).toBe('c2');
  });

  it.each([
    ['0', 'Estimated hours must be between 0.5 and 200'],
    ['500', 'Estimated hours must be between 0.5 and 200'],
    ['', 'Estimate the hours'],
  ])('rejects estimated hours of %p', async (hours, message) => {
    const { onSave } = renderModal();
    await userEvent.type(screen.getByLabelText('Title'), 'Essay');
    await userEvent.clear(screen.getByLabelText(/Estimated hours/));
    if (hours) await userEvent.type(screen.getByLabelText(/Estimated hours/), hours);
    await userEvent.click(screen.getByRole('button', { name: 'Add task' }));

    expect(screen.getByText(message)).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('requires a title', async () => {
    const { onSave } = renderModal();
    await userEvent.click(screen.getByRole('button', { name: 'Add task' }));
    expect(screen.getByText('Enter a title')).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('requires a course when the student has none yet', async () => {
    const { onSave } = renderModal({ courses: [] });
    await userEvent.type(screen.getByLabelText('Title'), 'Essay');
    await userEvent.click(screen.getByRole('button', { name: 'Add task' }));
    expect(screen.getByText('Choose a course')).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('pre-fills every field when editing', () => {
    renderModal({
      task: {
        id: 't1',
        title: 'Lab report',
        courseId: 'c2',
        type: 'project',
        dueDate: '2026-12-01T15:00:00.000Z',
        priority: 'low',
        estimatedHours: 5,
        notes: 'Bring data',
      },
    });
    expect(screen.getByRole('heading', { name: 'Edit task' })).toBeInTheDocument();
    expect(screen.getByLabelText('Title')).toHaveValue('Lab report');
    expect(screen.getByLabelText('Course')).toHaveValue('c2');
    expect(screen.getByLabelText('Project')).toBeChecked();
    expect(screen.getByLabelText('Low')).toBeChecked();
    expect(screen.getByLabelText(/Estimated hours/)).toHaveValue(5);
    expect(screen.getByLabelText(/Notes/)).toHaveValue('Bring data');
  });

  it('shows server field errors (422) next to the right inputs', async () => {
    const onSave = vi.fn().mockRejectedValue(
      new ApiError('Please fix the highlighted fields.', {
        status: 422,
        details: { dueDate: 'Enter a valid due date' },
      })
    );
    const { onClose } = renderModal({ onSave });
    await userEvent.type(screen.getByLabelText('Title'), 'Essay');
    await userEvent.click(screen.getByRole('button', { name: 'Add task' }));

    expect(await screen.findByText('Enter a valid due date')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('shows a general error for server failures', async () => {
    const onSave = vi.fn().mockRejectedValue(new ApiError('Something went wrong. (ref abc123)', { status: 500 }));
    renderModal({ onSave });
    await userEvent.type(screen.getByLabelText('Title'), 'Essay');
    await userEvent.click(screen.getByRole('button', { name: 'Add task' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('(ref abc123)');
  });
});
