import { useState } from 'react';
import Modal from '../../components/ui/Modal';
import Field from '../../components/ui/Field';
import Button from '../../components/ui/Button';
import { PRIORITIES, TASK_TYPES } from '../../utils/constants';
import { defaultDueDate, toDateTimeLocal } from '../../utils/dates';
import { isValid, validateTask } from '../../utils/validation';

/**
 * Create or edit a task (SSS-4): title, course, type, due date, priority and
 * estimated hours. Required fields are validated before anything is sent.
 */
export default function TaskFormModal({ task, courses, defaultCourseId, onSave, onClose }) {
  const isEdit = Boolean(task);
  const [form, setForm] = useState({
    title: task?.title || '',
    courseId: task?.courseId || defaultCourseId || courses[0]?.id || '',
    type: task?.type || 'assignment',
    dueDate: task ? toDateTimeLocal(task.dueDate) : defaultDueDate(),
    priority: task?.priority || 'medium',
    estimatedHours: task ? String(task.estimatedHours) : '2',
    notes: task?.notes || '',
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
    const nextErrors = validateTask(form);
    setErrors(nextErrors);
    if (!isValid(nextErrors)) return;

    setSaving(true);
    setFormError('');
    try {
      await onSave({
        title: form.title.trim(),
        courseId: form.courseId,
        type: form.type,
        dueDate: new Date(form.dueDate).toISOString(), // local time → UTC ISO
        priority: form.priority,
        estimatedHours: Number(form.estimatedHours),
        notes: form.notes.trim(),
      });
      onClose();
    } catch (error) {
      if (error.details) setErrors(error.details);
      else setFormError(error.message);
      setSaving(false);
    }
  }

  return (
    <Modal title={isEdit ? 'Edit task' : 'Add a task'} onClose={onClose}>
      <form className="form-grid" onSubmit={handleSubmit} noValidate>
        {formError && (
          <div className="alert alert-error" role="alert">
            {formError}
          </div>
        )}

        <Field label="Title" error={errors.title}>
          {(props) => (
            <input
              {...props}
              className="input"
              value={form.title}
              maxLength={120}
              placeholder="Chapter 4 problem set"
              onChange={(e) => set('title', e.target.value)}
            />
          )}
        </Field>

        <Field label="Course" error={errors.courseId}>
          {(props) => (
            <select
              {...props}
              className="select"
              value={form.courseId}
              onChange={(e) => set('courseId', e.target.value)}
            >
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.name}
                </option>
              ))}
            </select>
          )}
        </Field>

        <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="field-label" style={{ marginBottom: 8 }}>
            Type
          </legend>
          <div className="segmented">
            {TASK_TYPES.map((type) => (
              <label key={type.value}>
                <input
                  type="radio"
                  name="task-type"
                  value={type.value}
                  checked={form.type === type.value}
                  onChange={() => set('type', type.value)}
                />
                <span>{type.label}</span>
              </label>
            ))}
          </div>
          {errors.type && <p className="field-error">{errors.type}</p>}
        </fieldset>

        <div className="form-row">
          <Field label="Due" error={errors.dueDate}>
            {(props) => (
              <input
                {...props}
                className="input"
                type="datetime-local"
                value={form.dueDate}
                onChange={(e) => set('dueDate', e.target.value)}
              />
            )}
          </Field>
          <Field label="Estimated hours" hint="How long it will really take." error={errors.estimatedHours}>
            {(props) => (
              <input
                {...props}
                className="input"
                type="number"
                inputMode="decimal"
                min="0.5"
                max="200"
                step="0.5"
                value={form.estimatedHours}
                onChange={(e) => set('estimatedHours', e.target.value)}
              />
            )}
          </Field>
        </div>

        <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="field-label" style={{ marginBottom: 8 }}>
            Priority
          </legend>
          <div className="segmented">
            {PRIORITIES.map((priority) => (
              <label key={priority.value}>
                <input
                  type="radio"
                  name="task-priority"
                  value={priority.value}
                  checked={form.priority === priority.value}
                  onChange={() => set('priority', priority.value)}
                />
                <span>{priority.label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <Field label="Notes (optional)" error={errors.notes}>
          {(props) => (
            <textarea
              {...props}
              className="textarea"
              maxLength={500}
              value={form.notes}
              onChange={(e) => set('notes', e.target.value)}
            />
          )}
        </Field>

        <div className="modal-actions">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {isEdit ? 'Save changes' : 'Add task'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
