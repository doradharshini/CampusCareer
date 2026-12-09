import { Component, inject, signal } from '@angular/core';
import { AdminApi } from '../../core/api/admin.api';
import { ACTIVATION_LINK_BASE, MAX_CSV_BYTES } from '../../core/config';
import { errorMessage } from '../../core/errors/error-message';
import { ImportResult } from '../../core/models';
import { CopyButton } from '../../shared/copy-button';
import { CSV_HEADER, downloadText, sampleCsv } from './sample-csv';

/** /admin/import : bulk-create users from a CSV and show what happened to each row. */
@Component({
  selector: 'app-admin-import-page',
  imports: [CopyButton],
  template: `
    <div class="page-header">
      <div>
        <h1>CSV import</h1>
        <p class="muted">Create many students and alumni at once (max 1 MB, 500 rows).</p>
      </div>
      <div class="row">
        <button type="button" class="btn btn-ghost" (click)="downloadSample()">Download sample CSV</button>
        <label class="btn">
          {{ uploading() ? 'Importing...' : 'Upload CSV' }}
          <input type="file" accept=".csv,text/csv" hidden [disabled]="uploading()" (change)="onFile($event)" />
        </label>
      </div>
    </div>

    <section class="card">
      <h2>Expected header (exact)</h2>
      <code>{{ header }}</code>
      <p class="muted small" style="margin-bottom: 0">
        role is STUDENT or ALUMNI. Separate skills with ";". company and job_title are only used for ALUMNI.
      </p>
    </section>

    @if (error()) {
      <p class="alert alert-error" style="margin-top: 1rem">{{ error() }}</p>
    }

    @if (result(); as r) {
      <section class="card" style="margin-top: 1rem">
        <div class="row" style="gap: 2rem; margin-bottom: 1rem">
          <div><div class="stat">{{ r.total }}</div><div class="stat-label">rows</div></div>
          <div><div class="stat" style="color: var(--success)">{{ r.created }}</div><div class="stat-label">created</div></div>
          <div><div class="stat" style="color: var(--danger)">{{ r.failed }}</div><div class="stat-label">failed</div></div>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Line</th><th>Email</th><th>Status</th><th>Error / activation link</th></tr>
            </thead>
            <tbody>
              @for (row of r.rows; track row.line) {
                <tr>
                  <td>{{ row.line }}</td>
                  <td>{{ row.email }}</td>
                  <td><span class="badge status-{{ row.status }}">{{ row.status }}</span></td>
                  <td>
                    @if (row.error) {
                      <span class="field-error">{{ row.error }}</span>
                    }
                    @if (row.activationToken) {
                      <div class="row">
                        <code class="small" style="word-break: break-all">{{ link(row.activationToken) }}</code>
                        <app-copy-button [text]="link(row.activationToken)" />
                      </div>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    }
  `,
})
export class AdminImportPage {
  private readonly api = inject(AdminApi);
  protected readonly header = CSV_HEADER;
  protected readonly uploading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly result = signal<ImportResult | null>(null);

  protected link(token: string): string {
    return ACTIVATION_LINK_BASE + encodeURIComponent(token);
  }

  protected downloadSample(): void {
    downloadText('campuscareer-users-sample.csv', sampleCsv());
  }

  protected onFile(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    inputEl.value = '';
    if (!file) return;
    this.error.set(null);
    if (!file.name.toLowerCase().endsWith('.csv')) {
      this.error.set('Please choose a .csv file.');
      return;
    }
    if (file.size > MAX_CSV_BYTES) {
      this.error.set('The file is larger than 1 MB.');
      return;
    }
    this.uploading.set(true);
    this.api.importUsers(file).subscribe({
      next: (r) => {
        this.uploading.set(false);
        this.result.set(r);
      },
      error: (err: unknown) => {
        this.uploading.set(false);
        this.error.set(errorMessage(err));
      },
    });
  }
}
