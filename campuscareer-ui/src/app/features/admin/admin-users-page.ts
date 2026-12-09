import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AdminApi } from '../../core/api/admin.api';
import { SessionStore } from '../../core/auth/session.store';
import { ACTIVATION_LINK_BASE } from '../../core/config';
import { errorMessage, fieldErrors } from '../../core/errors/error-message';
import { InviteResponse, PageResponse, Role, UserResponse } from '../../core/models';
import { CopyButton } from '../../shared/copy-button';
import { FieldError } from '../../shared/field-error';
import { Pager } from '../../shared/pager';

/** /admin/users : paged user table, role filter, invite form, reinvite, enable/disable. */
@Component({
  selector: 'app-admin-users-page',
  imports: [DatePipe, FormsModule, ReactiveFormsModule, FieldError, Pager, CopyButton],
  templateUrl: './admin-users-page.html',
})
export class AdminUsersPage {
  private readonly api = inject(AdminApi);
  protected readonly me = inject(SessionStore).user;

  protected readonly roles: Role[] = ['STUDENT', 'ALUMNI', 'ADMIN'];
  protected readonly roleFilter = signal<Role | ''>('');
  protected readonly result = signal<PageResponse<UserResponse> | null>(null);
  protected readonly error = signal<string | null>(null);

  /** The last invite/reinvite, so the admin can copy the activation link. */
  protected readonly lastInvite = signal<InviteResponse | null>(null);
  protected readonly inviting = signal(false);
  protected readonly inviteError = signal<string | null>(null);
  protected readonly serverErrors = signal<Record<string, string>>({});

  protected readonly inviteForm = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    role: ['STUDENT' as Role, Validators.required],
  });

  constructor() {
    this.load(0);
  }

  protected link(invite: InviteResponse): string {
    return ACTIVATION_LINK_BASE + encodeURIComponent(invite.activationToken);
  }

  protected load(page: number): void {
    this.error.set(null);
    this.api.listUsers(this.roleFilter(), page).subscribe({
      next: (r) => this.result.set(r),
      error: (err: unknown) => this.error.set(errorMessage(err)),
    });
  }

  protected invite(): void {
    if (this.inviteForm.invalid) {
      this.inviteForm.markAllAsTouched();
      return;
    }
    this.inviting.set(true);
    this.inviteError.set(null);
    this.serverErrors.set({});
    this.api.invite(this.inviteForm.getRawValue()).subscribe({
      next: (res) => {
        this.inviting.set(false);
        this.lastInvite.set(res);
        this.inviteForm.reset({ email: '', role: this.inviteForm.controls.role.value });
        this.load(0);
      },
      error: (err: unknown) => {
        this.inviting.set(false);
        this.inviteError.set(errorMessage(err));
        this.serverErrors.set(fieldErrors(err));
      },
    });
  }

  protected reinvite(u: UserResponse): void {
    this.api.reinvite(u.id).subscribe({
      next: (res) => {
        this.lastInvite.set(res);
        this.replace(res.user);
      },
      error: (err: unknown) => this.error.set(errorMessage(err)),
    });
  }

  protected toggle(u: UserResponse): void {
    const next = u.status === 'DISABLED' ? 'ACTIVE' : 'DISABLED';
    if (next === 'DISABLED' && !window.confirm(`Disable ${u.email}? They will not be able to log in.`)) return;
    this.api.setStatus(u.id, next).subscribe({
      next: (updated) => this.replace(updated),
      error: (err: unknown) => this.error.set(errorMessage(err)),
    });
  }

  private replace(updated: UserResponse): void {
    const r = this.result();
    if (!r) return;
    this.result.set({ ...r, items: r.items.map((u) => (u.id === updated.id ? updated : u)) });
  }
}
