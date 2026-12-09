import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { Role } from '../models';
import { AuthService } from './auth.service';
import { SessionStore } from './session.store';

/**
 * Route guards decide "may the user open this page?" before the page loads.
 * Similar to `.requestMatchers(...).authenticated()` in Spring Security, but only for UX:
 * the backend still enforces every rule (a guard can be bypassed in the browser).
 */

/** Logged in? Otherwise go to /login. */
export const authGuard: CanActivateFn = () => {
  const router = inject(Router);
  return inject(AuthService)
    .ensureUser()
    .pipe(map((ok) => (ok ? true : router.createUrlTree(['/login']))));
};

/** Logged in AND one of the given roles? Otherwise go back to /dashboard. */
export function roleGuard(roles: Role[]): CanActivateFn {
  return () => {
    const router = inject(Router);
    const session = inject(SessionStore);
    return inject(AuthService)
      .ensureUser()
      .pipe(
        map((ok) => {
          if (!ok) return router.createUrlTree(['/login']);
          const role = session.role();
          return role && roles.includes(role) ? true : router.createUrlTree(['/dashboard']);
        }),
      );
  };
}

/** For /login and /activate: an already logged-in user goes straight to the dashboard. */
export const guestGuard: CanActivateFn = () => {
  const router = inject(Router);
  return inject(AuthService)
    .ensureUser()
    .pipe(map((ok) => (ok ? router.createUrlTree(['/dashboard']) : true)));
};
