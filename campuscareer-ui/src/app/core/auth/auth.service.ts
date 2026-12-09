import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, map, of, switchMap, tap } from 'rxjs';
import { API } from '../config';
import { ActivateRequest, LoginResponse, Me } from '../models';
import { SessionStore } from './session.store';

/**
 * Login, activation and "who am I". Like a Spring @Service, but in the browser.
 * `inject()` is Angular's way to get a dependency (like @Autowired) without a constructor.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly session = inject(SessionStore);

  readonly user = this.session.user;
  readonly isLoggedIn = this.session.isLoggedIn;

  /** POST /api/auth/login, keep the token, then load /api/auth/me. */
  login(email: string, password: string): Observable<Me> {
    return this.http.post<LoginResponse>(`${API}/auth/login`, { email, password }).pipe(
      tap((res) => this.session.setToken(res.accessToken)),
      switchMap(() => this.loadMe()),
    );
  }

  /** POST /api/auth/activate (204 No Content on success). */
  activate(body: ActivateRequest): Observable<void> {
    return this.http.post<void>(`${API}/auth/activate`, body);
  }

  /** GET /api/auth/me and store the result in the `user` signal. */
  loadMe(): Observable<Me> {
    return this.http.get<Me>(`${API}/auth/me`).pipe(tap((me) => this.session.setUser(me)));
  }

  /**
   * Used by route guards: true if we have a token AND /me works.
   * Loads /me only once; later calls answer from the signal.
   */
  ensureUser(): Observable<boolean> {
    if (!this.session.isLoggedIn()) return of(false);
    if (this.session.user()) return of(true);
    return this.loadMe().pipe(
      map(() => true),
      catchError(() => {
        this.session.clear();
        return of(false);
      }),
    );
  }

  logout(): void {
    this.session.clear();
    this.router.navigate(['/login']);
  }
}
