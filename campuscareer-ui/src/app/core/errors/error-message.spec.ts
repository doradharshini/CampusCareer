import { HttpErrorResponse } from '@angular/common/http';
import { errorMessage, fieldErrors } from './error-message';

function httpError(status: number, error: unknown = null): HttpErrorResponse {
  return new HttpErrorResponse({ status, error });
}

describe('errorMessage', () => {
  it('uses the problem-detail "detail"', () => {
    const err = httpError(409, { title: 'Conflict', status: 409, detail: 'Email already exists' });
    expect(errorMessage(err)).toBe('Email already exists');
  });

  it('says the AI service is unavailable on 503', () => {
    expect(errorMessage(httpError(503, { detail: 'upstream down' }))).toBe(
      'AI service is unavailable, try again later.',
    );
  });

  it('explains status 0 (backend not reachable)', () => {
    expect(errorMessage(httpError(0))).toContain('Cannot reach the server');
  });

  it('falls back to the title, then to a generic message', () => {
    expect(errorMessage(httpError(400, { title: 'Bad Request' }))).toBe('Bad Request');
    expect(errorMessage(httpError(500))).toContain('HTTP 500');
  });
});

describe('fieldErrors', () => {
  it('returns the errors map of a 400', () => {
    const err = httpError(400, { status: 400, detail: 'Invalid input', errors: { fullName: 'must not be blank' } });
    expect(fieldErrors(err)).toEqual({ fullName: 'must not be blank' });
  });

  it('returns an empty map for other errors', () => {
    expect(fieldErrors(new Error('x'))).toEqual({});
  });
});
