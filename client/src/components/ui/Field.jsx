import { useId } from 'react';

/**
 * Accessible form field: label, control, hint and error are linked with
 * htmlFor / aria-describedby / aria-invalid so screen readers announce them.
 *
 * Usage:
 *   <Field label="Email" error={errors.email}>
 *     {(props) => <input className="input" type="email" {...props} />}
 *   </Field>
 */
export default function Field({ label, hint, error, children }) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy })}
      {hint && !error && (
        <p className="field-hint" id={hintId}>
          {hint}
        </p>
      )}
      {error && (
        <p className="field-error" id={errorId}>
          {error}
        </p>
      )}
    </div>
  );
}
