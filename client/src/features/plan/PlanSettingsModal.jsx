import { useState } from 'react';
import Modal from '../../components/ui/Modal';
import Field from '../../components/ui/Field';
import Button from '../../components/ui/Button';
import { PLAN_STRATEGIES } from '../../utils/constants';
import { isValid, validatePlanSettings } from '../../utils/validation';

/**
 * Study-plan settings (SSS-5): how many hours a day the student can study and
 * which planning strategy to use. Saved on the user profile so the plan is the
 * same on every device.
 */
export default function PlanSettingsModal({ user, onSave, onClose }) {
  const [form, setForm] = useState({
    availableHoursPerDay: String(user?.availableHoursPerDay ?? 4),
    planStrategy: user?.planStrategy || 'balanced',
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  async function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = validatePlanSettings(form);
    setErrors(nextErrors);
    if (!isValid(nextErrors)) return;

    setSaving(true);
    setFormError('');
    try {
      await onSave({
        availableHoursPerDay: Number(form.availableHoursPerDay),
        planStrategy: form.planStrategy,
      });
      onClose();
    } catch (error) {
      if (error.details) setErrors(error.details);
      else setFormError(error.message);
      setSaving(false);
    }
  }

  return (
    <Modal title="Plan settings" onClose={onClose}>
      <form className="form-grid" onSubmit={handleSubmit} noValidate>
        {formError && (
          <div className="alert alert-error" role="alert">
            {formError}
          </div>
        )}

        <Field
          label="Study hours per day"
          hint="The most the plan will schedule on any one day."
          error={errors.availableHoursPerDay}
        >
          {(props) => (
            <input
              {...props}
              className="input"
              type="number"
              min="1"
              max="16"
              step="0.5"
              inputMode="decimal"
              value={form.availableHoursPerDay}
              onChange={(e) => set('availableHoursPerDay', e.target.value)}
            />
          )}
        </Field>

        <fieldset className="choice-group">
          <legend className="field-label">How should we plan?</legend>
          {PLAN_STRATEGIES.map((strategy) => (
            <label key={strategy.value} className="choice-card">
              <input
                type="radio"
                name="planStrategy"
                value={strategy.value}
                checked={form.planStrategy === strategy.value}
                onChange={() => set('planStrategy', strategy.value)}
              />
              <span>
                <strong>{strategy.label}</strong>
                <span>{strategy.description}</span>
              </span>
            </label>
          ))}
          {errors.planStrategy && <p className="field-error">{errors.planStrategy}</p>}
        </fieldset>

        <div className="modal-actions">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Save settings
          </Button>
        </div>
      </form>
    </Modal>
  );
}
