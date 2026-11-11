import { describe, expect, it } from 'vitest';
import {
  isValid,
  validateCourse,
  validateLogin,
  validateRegister,
  validateTask,
} from './validation';

describe('validateRegister', () => {
  const valid = { name: 'Sam', email: 'sam@school.edu', password: 'longenough', confirmPassword: 'longenough' };

  it('accepts a valid form', () => {
    expect(isValid(validateRegister(valid))).toBe(true);
  });

  it('requires every field and an 8+ character password', () => {
    const errors = validateRegister({ name: ' ', email: 'nope', password: 'short', confirmPassword: 'short' });
    expect(errors).toMatchObject({
      name: expect.any(String),
      email: 'Enter a valid email address',
      password: 'Password must be at least 8 characters',
    });
  });

  it('flags mismatched passwords', () => {
    expect(validateRegister({ ...valid, confirmPassword: 'different1' }).confirmPassword).toBe(
      'Passwords do not match'
    );
  });
});

describe('validateLogin', () => {
  it('requires email and password', () => {
    expect(Object.keys(validateLogin({}))).toEqual(['email', 'password']);
  });
});

describe('validateCourse', () => {
  it('accepts a valid course', () => {
    expect(validateCourse({ name: 'Physics', color: '#4f63d8', creditHours: '4' })).toEqual({});
  });

  it('rejects missing name, bad colour and out-of-range credits', () => {
    const errors = validateCourse({ name: '', color: 'red', creditHours: '20' });
    expect(Object.keys(errors).sort()).toEqual(['color', 'creditHours', 'name']);
  });
});

describe('validateTask', () => {
  const valid = {
    title: 'Essay',
    courseId: 'abc',
    type: 'assignment',
    dueDate: '2026-12-01T10:00',
    estimatedHours: '3',
  };

  it('accepts a valid task', () => {
    expect(validateTask(valid)).toEqual({});
  });

  it('validates required fields before saving (SSS-4)', () => {
    const errors = validateTask({});
    expect(Object.keys(errors).sort()).toEqual(['courseId', 'dueDate', 'estimatedHours', 'title', 'type']);
  });

  it('enforces the 0.5–200 hour range', () => {
    expect(validateTask({ ...valid, estimatedHours: '0.25' }).estimatedHours).toMatch(/between/);
  });
});
