/**
 * Client-side validation mirrors the server rules so users get instant
 * feedback. The server still validates everything (NFR-2) — these functions
 * are a convenience, not a security boundary.
 *
 * Each validator returns an errors object: { field: message }. Empty = valid.
 */
export const MIN_PASSWORD_LENGTH = 8;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

export const isValid = (errors) => Object.keys(errors).length === 0;

export function validateRegister({ name = '', email = '', password = '', confirmPassword = '' }) {
  const errors = {};
  if (!name.trim()) errors.name = 'Enter your name';
  else if (name.trim().length > 60) errors.name = 'Name must be 60 characters or fewer';

  if (!email.trim()) errors.email = 'Enter your email';
  else if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'Enter a valid email address';

  if (!password) errors.password = 'Create a password';
  else if (password.length < MIN_PASSWORD_LENGTH)
    errors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;

  if (password && confirmPassword !== password) errors.confirmPassword = 'Passwords do not match';
  return errors;
}

export function validateLogin({ email = '', password = '' }) {
  const errors = {};
  if (!email.trim()) errors.email = 'Enter your email';
  if (!password) errors.password = 'Enter your password';
  return errors;
}

export function validateCourse({ name = '', color = '', creditHours = '' }) {
  const errors = {};
  if (!name.trim()) errors.name = 'Enter a course name';
  else if (name.trim().length > 80) errors.name = 'Course name must be 80 characters or fewer';

  if (!HEX_COLOR.test(color)) errors.color = 'Pick a color';

  const credits = Number(creditHours);
  if (creditHours === '' || Number.isNaN(credits)) errors.creditHours = 'Enter credit hours';
  else if (credits < 0 || credits > 12) errors.creditHours = 'Credit hours must be from 0 to 12';
  return errors;
}

export function validateTask({ title = '', courseId = '', type = '', dueDate = '', estimatedHours = '' }) {
  const errors = {};
  if (!title.trim()) errors.title = 'Enter a title';
  else if (title.trim().length > 120) errors.title = 'Title must be 120 characters or fewer';

  if (!courseId) errors.courseId = 'Choose a course';
  if (!type) errors.type = 'Choose a type';

  if (!dueDate) errors.dueDate = 'Choose a due date';
  else if (Number.isNaN(new Date(dueDate).getTime())) errors.dueDate = 'Enter a valid due date';

  const hours = Number(estimatedHours);
  if (estimatedHours === '' || Number.isNaN(hours)) errors.estimatedHours = 'Estimate the hours';
  else if (hours < 0.5 || hours > 200)
    errors.estimatedHours = 'Estimated hours must be between 0.5 and 200';
  return errors;
}

/** Study-plan settings (SSS-5): mirrors PATCH /api/auth/me rules. */
export function validatePlanSettings({ availableHoursPerDay = '', planStrategy = '' }) {
  const errors = {};
  const hours = Number(availableHoursPerDay);
  if (availableHoursPerDay === '' || Number.isNaN(hours) || hours < 1 || hours > 16) {
    errors.availableHoursPerDay = 'Enter between 1 and 16 hours';
  }
  if (!planStrategy) errors.planStrategy = 'Choose how to plan';
  return errors;
}
