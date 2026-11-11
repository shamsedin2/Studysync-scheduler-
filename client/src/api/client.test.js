import { describe, expect, it } from 'vitest';
import { ApiError, toApiError } from './client';

describe('toApiError', () => {
  it('uses the server message and field details', () => {
    const error = toApiError({
      response: { status: 422, data: { error: { message: 'Fix fields', details: { name: 'Required' } } } },
    });
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 422, message: 'Fix fields', details: { name: 'Required' } });
  });

  it('explains timeouts (e.g. a cold-starting free server)', () => {
    expect(toApiError({ code: 'ECONNABORTED' }).message).toMatch(/waking up/);
  });

  it('explains network failures', () => {
    expect(toApiError({}).message).toMatch(/Cannot reach the server/);
  });

  it('passes ApiErrors through untouched', () => {
    const original = new ApiError('x', { status: 400 });
    expect(toApiError(original)).toBe(original);
  });
});
