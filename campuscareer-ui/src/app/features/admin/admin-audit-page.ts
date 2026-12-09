import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { AdminApi } from '../../core/api/admin.api';
import { errorMessage } from '../../core/errors/error-message';
import { AuditEntry, PageResponse } from '../../core/models';
import { Pager } from '../../shared/pager';

/** /admin/audit : who did what, newest first. */
@Component({
  selector: 'app-admin-audit-page',
  imports: [DatePipe, Pager],
  template: `
    <div class="page-header">
      <div>
        <h1>Audit log</h1>
        <p class="muted">Important actions recorded by the backend.</p>
      </div>
    </div>
    @if (error()) {
      <p class="alert alert-error">{{ error() }}</p>
    }
    @if (result(); as r) {
      <section class="card">
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>When</th><th>Actor</th><th>Action</th><th>Target</th><th>Details</th></tr>
            </thead>
            <tbody>
              @for (a of r.items; track a.id) {
                <tr>
                  <td style="white-space: nowrap">{{ a.createdAt | date: 'medium' }}</td>
                  <td>{{ a.actorEmail || a.actorId || 'system' }}</td>
                  <td><span class="badge">{{ a.action }}</span></td>
                  <td>{{ a.targetType }}{{ a.targetId != null ? ' #' + a.targetId : '' }}</td>
                  <td class="muted small">{{ a.details }}</td>
                </tr>
              } @empty {
                <tr><td colspan="5" class="empty">No audit entries.</td></tr>
              }
            </tbody>
          </table>
        </div>
        <app-pager [page]="r.page" [totalPages]="r.totalPages" [totalItems]="r.totalItems" (pageChange)="load($event)" />
      </section>
    }
  `,
})
export class AdminAuditPage {
  private readonly api = inject(AdminApi);
  protected readonly result = signal<PageResponse<AuditEntry> | null>(null);
  protected readonly error = signal<string | null>(null);

  constructor() {
    this.load(0);
  }

  protected load(page: number): void {
    this.api.audit(page).subscribe({
      next: (r) => this.result.set(r),
      error: (err: unknown) => this.error.set(errorMessage(err)),
    });
  }
}
