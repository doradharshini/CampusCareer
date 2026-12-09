import { Injectable, computed, signal } from '@angular/core';
import { Me } from '../models';

const TOKEN_KEY = 'cc.accessToken';

/**
 * Holds "who is logged in" as signals.
 * A signal is a box holding a value; anything that reads it (a template, a computed)
 * re-runs automatically when the value changes.
 *
 * This store has NO HttpClient dependency on purpose, so the HTTP interceptor can use it
 * without creating a circular dependency (HttpClient -> interceptor -> HttpClient).
 */
@Injectable({ providedIn: 'root' })
export class SessionStore {
  private readonly _token = signal<string | null>(readToken());
  private readonly _user = signal<Me | null>(null);

  /** Read-only views: components can read but not set them. */
  readonly token = this._token.asReadonly();
  readonly user = this._user.asReadonly();
  readonly isLoggedIn = computed(() => this._token() !== null);
  readonly role = computed(() => this._user()?.role ?? null);

  setToken(token: string): void {
    localStorage.setItem(TOKEN_KEY, token);
    this._token.set(token);
  }

  setUser(user: Me): void {
    this._user.set(user);
  }

  clear(): void {
    localStorage.removeItem(TOKEN_KEY);
    this._token.set(null);
    this._user.set(null);
  }
}

/** Reads the stored token, dropping it if its `exp` claim is already in the past. */
function readToken(): string | null {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token && isExpired(token)) {
    localStorage.removeItem(TOKEN_KEY);
    return null;
  }
  return token;
}

/**
 * A JWT is three base64url parts: header.payload.signature. We only peek at payload.exp
 * (seconds since 1970) to skip a doomed request. The SERVER still verifies the signature.
 */
export function isExpired(token: string, nowMs = Date.now()): boolean {
  try {
    const payload = token.split('.')[1];
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    const exp = (JSON.parse(json) as { exp?: number }).exp;
    return typeof exp === 'number' && exp * 1000 <= nowMs;
  } catch {
    return false; // not decodable: let the server decide
  }
}
