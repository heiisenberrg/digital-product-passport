import { describe, expect, it } from 'vitest';
import { ApiError, retryAfterOf, unwrap } from './error';

describe('retryAfterOf', () => {
  it('reads the seconds of a plain Retry-After', () => {
    expect(retryAfterOf(new Headers({ 'Retry-After': '30' }))).toBe(30);
  });

  it('reads the API’s named limits, the longest wait winning', () => {
    expect(
      retryAfterOf(
        new Headers({
          'Retry-After-sign-in': '42',
          'Retry-After-sign-in-address': '12',
        }),
      ),
    ).toBe(42);
  });

  it('says nothing without a wait in seconds', () => {
    expect(retryAfterOf(new Headers())).toBeUndefined();
    expect(
      retryAfterOf(
        new Headers({ 'Retry-After': 'Wed, 16 Dec 2026 07:28:00 GMT' }),
      ),
    ).toBeUndefined();
  });
});

describe('unwrap', () => {
  it('keeps the answer’s wait on the error it throws', () => {
    const response = new Response(null, {
      status: 429,
      headers: { 'Retry-After-sign-in': '42' },
    });
    const thrown = (() => {
      try {
        unwrap({
          error: { type: 'about:blank', title: 'Too many', status: 429 },
          response,
        });
      } catch (error) {
        return error;
      }
    })();
    expect(thrown).toBeInstanceOf(ApiError);
    expect((thrown as ApiError).retryAfter).toBe(42);
  });
});
