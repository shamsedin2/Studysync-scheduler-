import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CourseFormModal from './CourseFormModal';
import { ApiError } from '../../api/client';
import { COURSE_COLORS } from '../../utils/constants';

function renderModal(props = {}) {
  const onSave = props.onSave || vi.fn().mockResolvedValue({});
  const onClose = vi.fn();
  render(<CourseFormModal onSave={onSave} onClose={onClose} {...props} />);
  return { onSave, onClose };
}

describe('CourseFormModal (SSS-3)', () => {
  it('saves a new course with trimmed name, colour and numeric credits', async () => {
    const { onSave, onClose } = renderModal();
    await userEvent.type(screen.getByLabelText(/Course name/), '  Data Structures  ');
    await userEvent.clear(screen.getByLabelText('Credit hours'));
    await userEvent.type(screen.getByLabelText('Credit hours'), '4');
    await userEvent.click(screen.getByRole('button', { name: 'Add course' }));

    expect(onSave).toHaveBeenCalledWith({
      name: 'Data Structures',
      color: COURSE_COLORS[0].value,
      creditHours: 4,
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('defaults a new course to a colour that is not used yet', async () => {
    const { onSave } = renderModal({ usedColors: [COURSE_COLORS[0].value] });
    await userEvent.type(screen.getByLabelText(/Course name/), 'Biology');
    await userEvent.click(screen.getByRole('button', { name: 'Add course' }));
    expect(onSave.mock.calls[0][0].color).toBe(COURSE_COLORS[1].value);
  });

  it('blocks an empty name and out-of-range credits without calling the API', async () => {
    const { onSave } = renderModal();
    await userEvent.clear(screen.getByLabelText('Credit hours'));
    await userEvent.type(screen.getByLabelText('Credit hours'), '20');
    await userEvent.click(screen.getByRole('button', { name: 'Add course' }));

    expect(screen.getByText('Enter a course name')).toBeInTheDocument();
    expect(screen.getByText('Credit hours must be from 0 to 12')).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('pre-fills the form when editing', () => {
    renderModal({ course: { id: 'c1', name: 'Physics', color: COURSE_COLORS[2].value, creditHours: 4 } });
    expect(screen.getByRole('heading', { name: 'Edit course' })).toBeInTheDocument();
    expect(screen.getByLabelText(/Course name/)).toHaveValue('Physics');
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeInTheDocument();
  });

  it('shows a duplicate-name error (409) next to the name field and stays open', async () => {
    const onSave = vi.fn().mockRejectedValue(
      new ApiError('You already have a course with this name', { status: 409 })
    );
    const { onClose } = renderModal({ onSave });
    await userEvent.type(screen.getByLabelText(/Course name/), 'Physics');
    await userEvent.click(screen.getByRole('button', { name: 'Add course' }));

    expect(await screen.findByText('You already have a course with this name')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Add course' })).toBeEnabled();
  });

  it('shows a general error when the server cannot be reached', async () => {
    const onSave = vi.fn().mockRejectedValue(new ApiError('Cannot reach the server.'));
    renderModal({ onSave });
    await userEvent.type(screen.getByLabelText(/Course name/), 'Physics');
    await userEvent.click(screen.getByRole('button', { name: 'Add course' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server.');
  });

  it('closes on Escape and on Cancel', async () => {
    const { onClose } = renderModal();
    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
