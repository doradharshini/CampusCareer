import { HttpErrorResponse } from '@angular/common/http';
import { ProblemDetail } from '../models';

/**
 * Turns any error from HttpClient into one human sentence.
 * The backend sends RFC 9457 problem details: { title, status, detail, errors? }.
 */
export function errorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (!(err instanceof HttpErrorResponse)) {
    return err instanceof Error ? err.message : fallback;
  }
  const body = problem(err);
  switch (err.status) {
    case 0:
      return 'Cannot reach the server. Is the backend running on port 8080?';
    case 503:
      return 'AI service is unavailable, try again later.';
    case 401:
      return body?.detail ?? 'Please log in again.';
    case 403:
      return body?.detail ?? 'You do not have permission to do this.';
  }
  if (body?.detail) return body.detail;
  if (body?.errors && Object.keys(body.errors).length > 0) return 'Please fix the highlighted fields.';
  if (body?.title) return body.title;
  return `${fallback} (HTTP ${err.status})`;
}

/** Field-level messages from a 400 response, e.g. { fullName: "must not be blank" }. */
export function fieldErrors(err: unknown): Record<string, string> {
  if (err instanceof HttpErrorResponse) {
    return problem(err)?.errors ?? {};
  }
  return {};
}

/** The error body if it looks like a problem detail (it may be empty or plain text). */
function problem(err: HttpErrorResponse): ProblemDetail | null {
  const body: unknown = err.error;
  if (body && typeof body === 'object') return body as ProblemDetail;
  if (typeof body === 'string' && body.trim().startsWith('{')) {
    try {
      return JSON.parse(body) as ProblemDetail;
    } catch {
      return null;
    }
  }
  return null;
}
