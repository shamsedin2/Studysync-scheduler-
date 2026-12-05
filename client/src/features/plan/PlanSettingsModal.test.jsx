import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PlanSettingsModal from './PlanSettingsModal';

const user = { name: 'Sam', availableHoursPerDay: 4, planStrategy: 'balanced' };

describe('PlanSettingsModal (SSS-5)', () => {
  it('shows the saved hours and strategy', () => {
    render(<PlanSettingsModal user={user} onSave={vi.fn()} onClose={vi.fn()} />);
    expect(screen.getByLabelText('Study hours per day')).toHaveValue(4);
    expect(screen.getByRole('radio', { name: /Balanced/ })).toBeChecked();
  });

  it('blocks out-of-range hours without calling the API', async () => {
    const onSave = vi.fn();
    render(<PlanSettingsModal user={user} onSave={onSave} onClose={vi.fn()} />);
    const hours = screen.getByLabelText('Study hours per day');
    await userEvent.clear(hours);
    await userEvent.type(hours, '20');
    await userEvent.click(screen.getByRole('button', { name: 'Save settings' }));

    expect(screen.getByText('Enter between 1 and 16 hours')).toBeInTheDocument();
    expect(hours).toHaveAttribute('aria-invalid', 'true');
    expect(onSave).not.toHaveBeenCalled();
  });

  it('saves numeric hours and the chosen strategy, then closes', async () => {
    const onSave = vi.fn().mockResolvedValue({});
    const onClose = vi.fn();
    render(<PlanSettingsModal user={user} onSave={onSave} onClose={onClose} />);
    const hours = screen.getByLabelText('Study hours per day');
    await userEvent.clear(hours);
    await userEvent.type(hours, '2.5');
    await userEvent.click(screen.getByRole('radio', { name: /Deadline first/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Save settings' }));

    expect(onSave).toHaveBeenCalledWith({ availableHoursPerDay: 2.5, planStrategy: 'deadline' });
    expect(onClose).toHaveBeenCalled();
  });

  it('shows server-side field errors next to the field', async () => {
    const error = Object.assign(new Error('Please fix the highlighted fields.'), {
      details: { availableHoursPerDay: 'Study hours per day must be between 1 and 16' },
    });
    render(<PlanSettingsModal user={user} onSave={vi.fn().mockRejectedValue(error)} onClose={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save settings' }));
    expect(await screen.findByText('Study hours per day must be between 1 and 16')).toBeInTheDocument();
  });
});
