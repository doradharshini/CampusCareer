import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { AdminApi } from '../../core/api/admin.api';
import { errorMessage } from '../../core/errors/error-message';
import { AiCallEntry, PageResponse } from '../../core/models';
import { Pager } from '../../shared/pager';

/** /admin/ai-calls : every call the backend made to the AI service (for cost and failure tracking). */
@Component({
  selector: 'app-admin-ai-calls-page',
  imports: [DatePipe, Pager],
  template: `
    <div class="page-header">
      <div>
        <h1>AI calls</h1>
        <p class="muted">Each call to the Python AI service: feature, mode, latency and errors.</p>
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
              <tr><th>When</th><th>User</th><th>Feature</th><th>Mode</th><th>Result</th><th>Latency</th><th>Error</th></tr>
            </thead>
            <tbody>
              @for (c of r.items; track c.id) {
                <tr>
                  <td style="white-space: nowrap">{{ c.createdAt | date: 'medium' }}</td>
                  <td>{{ c.userId ?? '-' }}</td>
                  <td>{{ c.feature }}</td>
                  <td><span class="badge" [class.badge-ai]="c.mode === 'claude'">{{ c.mode }}</span></td>
                  <td><span class="badge status-{{ c.success }}">{{ c.success ? 'OK' : 'FAILED' }}</span></td>
                  <td>{{ c.latencyMs }} ms</td>
                  <td class="field-error">{{ c.error }}</td>
                </tr>
              } @empty {
                <tr><td colspan="7" class="empty">No AI calls yet.</td></tr>
              }
            </tbody>
          </table>
        </div>
        <app-pager [page]="r.page" [totalPages]="r.totalPages" [totalItems]="r.totalItems" (pageChange)="load($event)" />
      </section>
    }
  `,
})
export class AdminAiCallsPage {
  private readonly api = inject(AdminApi);
  protected readonly result = signal<PageResponse<AiCallEntry> | null>(null);
  protected readonly error = signal<string | null>(null);

  constructor() {
    this.load(0);
  }

  protected load(page: number): void {
    this.api.aiCalls(page).subscribe({
      next: (r) => this.result.set(r),
      error: (err: unknown) => this.error.set(errorMessage(err)),
    });
  }
}
