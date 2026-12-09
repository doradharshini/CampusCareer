import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { SessionStore } from './session.store';

/** Calls that must NOT carry a token (you are not logged in yet). */
const PUBLIC_URLS = ['/api/auth/login', '/api/auth/activate'];

/**
 * A functional HTTP interceptor: every HttpClient request passes through this function,
 * like a servlet Filter / Spring OncePerRequestFilter in the backend.
 *  1. Adds `Authorization: Bearer <token>` to /api calls.
 *  2. If the server answers 401 (token missing/expired), clears the session and goes to /login.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const session = inject(SessionStore);
  const router = inject(Router);

  const isApi = req.url.startsWith('/api');
  const isPublic = PUBLIC_URLS.some((u) => req.url.startsWith(u));
  const token = session.token();

  // Requests are immutable, so we clone with the extra header.
  const authReq =
    isApi && !isPublic && token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(authReq).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse && err.status === 401 && !isPublic) {
        session.clear();
        router.navigate(['/login'], { queryParams: { expired: 1 } });
      }
      return throwError(() => err); // still let the caller see the error
    }),
  );
};
