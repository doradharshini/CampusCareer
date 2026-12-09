import { Component, inject, input, signal } from '@angular/core';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { errorMessage, fieldErrors } from '../../core/errors/error-message';
import { FieldError } from '../../shared/field-error';

/** A group-level validator: both password fields must be equal. */
function samePasswords(group: AbstractControl): ValidationErrors | null {
  const a = group.get('password')?.value;
  const b = group.get('confirm')?.value;
  return a && b && a !== b ? { mismatch: true } : null;
}

/** /activate?token=... : the invited user chooses a password (10..72 chars). */
@Component({
  selector: 'app-activate-page',
  imports: [ReactiveFormsModule, FieldError, RouterLink],
  template: `
    <div class="auth-page">
      <div class="card auth-card">
        <div class="brand-line"><span>CC</span><span>CampusCareer AI</span></div>
        <h1>Activate your account</h1>

        @if (!token()) {
          <p class="alert alert-error">This activation link has no token. Ask your admin for a new link.</p>
        } @else if (done()) {
          <p class="alert alert-success">Your password is set. Taking you to the login page...</p>
        } @else {
          <p class="muted small">Choose a password (at least 10 characters).</p>
          @if (error()) {
            <p class="alert alert-error">{{ error() }}</p>
          }
          <form class="form" [formGroup]="form" (ngSubmit)="submit()">
            <div class="field">
              <label for="password">New password</label>
              <input id="password" type="password" formControlName="password" autocomplete="new-password" />
              <app-field-error [control]="form.controls.password" label="Password" [server]="serverErrors()['password']" />
            </div>
            <div class="field">
              <label for="confirm">Repeat password</label>
              <input id="confirm" type="password" formControlName="confirm" autocomplete="new-password" />
              <app-field-error [control]="form.controls.confirm" label="Repeat password" />
              @if (form.errors?.['mismatch'] && form.controls.confirm.touched) {
                <small class="field-error">The two passwords do not match.</small>
              }
            </div>
            <button class="btn" type="submit" [disabled]="loading()">Set password</button>
          </form>
        }
        <p class="small"><a routerLink="/login">Back to login</a></p>
      </div>
    </div>
  `,
})
export class ActivatePage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** The ?token= query parameter (component input binding). */
  readonly token = input<string>();

  protected readonly loading = signal(false);
  protected readonly done = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly serverErrors = signal<Record<string, string>>({});

  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      password: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(72)]],
      confirm: ['', Validators.required],
    },
    { validators: samePasswords },
  );

  protected submit(): void {
    const token = this.token();
    if (!token) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    this.auth.activate({ token, password: this.form.controls.password.value }).subscribe({
      next: () => {
        this.done.set(true);
        setTimeout(() => this.router.navigate(['/login']), 1500);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.error.set(errorMessage(err));
        this.serverErrors.set(fieldErrors(err));
      },
    });
  }
}
