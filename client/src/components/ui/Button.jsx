/**
 * Button with variants and a built-in loading state.
 * While `loading`, the button is disabled and shows a spinner so users
 * cannot submit a form twice.
 */
export default function Button({
  variant = 'primary',
  size,
  block = false,
  loading = false,
  disabled,
  children,
  className = '',
  type = 'button',
  ...rest
}) {
  const classes = [
    'btn',
    `btn-${variant}`,
    size ? `btn-${size}` : '',
    block ? 'btn-block' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button type={type} className={classes} disabled={disabled || loading} aria-busy={loading} {...rest}>
      {loading && <span className="spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}
