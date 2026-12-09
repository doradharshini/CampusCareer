import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';

import { routes } from './app.routes';
import { authInterceptor } from './core/auth/auth.interceptor';

/**
 * App-wide providers (like a Spring @Configuration class).
 * - provideRouter: the URL -> page table in app.routes.ts.
 *   withComponentInputBinding lets a route param like :userId arrive as a component input().
 * - provideHttpClient: HttpClient, with our auth interceptor on every request.
 */
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([authInterceptor])),
  ],
};
