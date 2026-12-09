import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { errorMessage } from '../../core/errors/error-message';
import { FieldError } from '../../shared/field-error';

/**
 * Login page. Uses a *reactive form*: the form is described in TypeScript (fields + validators)
 * and the template binds to it with [formGroup] / formControlName.
 */
@Component({
  selector: 'app-login-page',
  imports: [ReactiveFormsModule, FieldError],
  template: `
    <div class="auth-page">
      <div class="card auth-card">
        <div class="brand-line"><span>CC</span><span>CampusCareer AI</span></div>
        <h1>Log in</h1>
        <p class="muted small">Use the account your college admin invited you with.</p>

        @if (expired()) {
          <p class="alert alert-info">Your session ended. Please log in again.</p>
        }
        @if (error()) {
          <p class="alert alert-error">{{ error() }}</p>
        }

        <form class="form" [formGroup]="form" (ngSubmit)="submit()">
          <div class="field">
            <label for="email">Email</label>
            <input id="email" type="email" formControlName="email" autocomplete="username" />
            <app-field-error [control]="form.controls.email" label="Email" />
          </div>
          <div class="field">
            <label for="password">Password</label>
            <input id="password" type="password" formControlName="password" autocomplete="current-password" />
            <app-field-error [control]="form.controls.password" label="Password" />
          </div>
          <button class="btn" type="submit" [disabled]="loading()">
            @if (loading()) {
              <span class="spinner"></span>
            }
            Log in
          </button>
        </form>
        <p class="muted small">Demo: student1&#64;example.com / alumni1&#64;example.com (password Demo-Pass-1)</p>
      </div>
    </div>
  `,
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** ?expired=1 from the interceptor arrives here thanks to withComponentInputBinding(). */
  readonly expired = input<string>();

  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched(); // show every validation message
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    const { email, password } = this.form.getRawValue();
    this.auth.login(email, password).subscribe({
      next: () => this.router.navigate(['/dashboard']),
      error: (err: unknown) => {
        this.loading.set(false);
        const wrongLogin = err instanceof HttpErrorResponse && (err.status === 401 || err.status === 400);
        this.error.set(wrongLogin ? 'Wrong email or password.' : errorMessage(err));
      },
    });
  }
}
