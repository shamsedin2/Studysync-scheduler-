import { useState } from 'react';
import Modal from '../../components/ui/Modal';
import Field from '../../components/ui/Field';
import Button from '../../components/ui/Button';
import { COURSE_COLORS } from '../../utils/constants';
import { isValid, validateCourse } from '../../utils/validation';

/**
 * Create or edit a course (SSS-3). Pass `course` to edit; omit to create.
 * `usedColors` lets a new course default to a colour not yet taken.
 */
export default function CourseFormModal({ course, usedColors = [], onSave, onClose }) {
  const isEdit = Boolean(course);
  const firstFreeColor =
    COURSE_COLORS.find((c) => !usedColors.includes(c.value))?.value || COURSE_COLORS[0].value;

  const [form, setForm] = useState({
    name: course?.name || '',
    color: course?.color || firstFreeColor,
    creditHours: course ? String(course.creditHours) : '3',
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
    const nextErrors = validateCourse(form);
    setErrors(nextErrors);
    if (!isValid(nextErrors)) return;

    setSaving(true);
    setFormError('');
    try {
      await onSave({
        name: form.name.trim(),
        color: form.color,
        creditHours: Number(form.creditHours),
      });
      onClose();
    } catch (error) {
      if (error.status === 409) setErrors({ name: error.message });
      else if (error.details) setErrors(error.details);
      else setFormError(error.message);
      setSaving(false);
    }
  }

  return (
    <Modal title={isEdit ? 'Edit course' : 'Add a course'} onClose={onClose}>
      <form className="form-grid" onSubmit={handleSubmit} noValidate>
        {formError && (
          <div className="alert alert-error" role="alert">
            {formError}
          </div>
        )}

        <Field label="Course name" hint="For example, Data Structures or BIO 101." error={errors.name}>
          {(props) => (
            <input
              {...props}
              className="input"
              value={form.name}
              maxLength={80}
              onChange={(e) => set('name', e.target.value)}
            />
          )}
        </Field>

        <Field label="Credit hours" error={errors.creditHours}>
          {(props) => (
            <input
              {...props}
              className="input"
              type="number"
              inputMode="decimal"
              min="0"
              max="12"
              step="0.5"
              value={form.creditHours}
              onChange={(e) => set('creditHours', e.target.value)}
              style={{ maxWidth: 140 }}
            />
          )}
        </Field>

        <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="field-label" style={{ marginBottom: 8 }}>
            Color
          </legend>
          <div className="swatches">
            {COURSE_COLORS.map((color) => (
              <label key={color.value} className="swatch" title={color.name}>
                <input
                  type="radio"
                  name="course-color"
                  value={color.value}
                  checked={form.color === color.value}
                  onChange={() => set('color', color.value)}
                  aria-label={color.name}
                />
                <span style={{ '--c': color.value }} />
              </label>
            ))}
          </div>
          {errors.color && <p className="field-error">{errors.color}</p>}
        </fieldset>

        <div className="modal-actions">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {isEdit ? 'Save changes' : 'Add course'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
