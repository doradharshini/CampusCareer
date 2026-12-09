import { KeyValuePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminApi } from '../../core/api/admin.api';
import { errorMessage } from '../../core/errors/error-message';
import { AdminStats, AiHealth } from '../../core/models';

/** ADMIN: numbers from /api/admin/stats and the AI service health. */
@Component({
  selector: 'app-admin-dashboard',
  imports: [RouterLink, KeyValuePipe],
  template: `
    @if (error()) {
      <p class="alert alert-error">{{ error() }}</p>
    }

    @if (stats(); as s) {
      <div class="grid">
        <div class="card">
          <div class="stat">{{ s.usersByRole.STUDENT }}</div>
          <div class="stat-label">Students</div>
        </div>
        <div class="card">
          <div class="stat">{{ s.usersByRole.ALUMNI }}</div>
          <div class="stat-label">Alumni</div>
        </div>
        <div class="card">
          <div class="stat">{{ s.usersByRole.ADMIN }}</div>
          <div class="stat-label">Admins</div>
        </div>
        <div class="card">
          <div class="stat">{{ s.activeUsers }}</div>
          <div class="stat-label">Active users</div>
        </div>
        <div class="card">
          <div class="stat">{{ s.resumesParsed }}</div>
          <div class="stat-label">Resumes parsed</div>
        </div>
        <div class="card">
          <div class="stat">{{ s.knowledgeDocuments }}</div>
          <div class="stat-label">Knowledge documents</div>
        </div>
      </div>

      <div class="grid-2" style="margin-top: 1rem">
        <section class="card">
          <h2>Referrals by status</h2>
          <div class="row">
            @for (entry of s.referralsByStatus | keyvalue; track entry.key) {
              <span class="badge status-{{ entry.key }}">{{ entry.key }}: {{ entry.value }}</span>
            } @empty {
              <span class="muted">No referrals yet.</span>
            }
          </div>
        </section>

        <section class="card">
          <div class="card-title">
            <h2>AI calls</h2>
            <a routerLink="/admin/ai-calls" class="btn btn-small btn-ghost">Details</a>
          </div>
          <div class="row" style="gap: 2rem">
            <div><div class="stat">{{ s.aiCalls.total }}</div><div class="stat-label">total</div></div>
            <div><div class="stat">{{ s.aiCalls.failed }}</div><div class="stat-label">failed</div></div>
            <div><div class="stat">{{ s.aiCalls.avgLatencyMs }}</div><div class="stat-label">avg ms</div></div>
          </div>
        </section>
      </div>
    }

    <section class="card" style="margin-top: 1rem">
      <div class="card-title">
        <h2>AI service health</h2>
        <button type="button" class="btn btn-small btn-ghost" (click)="loadHealth()">Check again</button>
      </div>
      @if (health(); as h) {
        <div class="row">
          <span class="badge status-{{ h.reachable }}">{{ h.reachable ? 'Reachable' : 'Unreachable' }}</span>
          <span class="muted small">mode: <strong>{{ h.mode }}</strong></span>
          <span class="muted small">embeddings: <strong>{{ h.embeddingProvider }}</strong></span>
        </div>
      } @else if (healthError()) {
        <p class="alert alert-error">{{ healthError() }}</p>
      } @else {
        <p class="muted">Checking...</p>
      }
    </section>
  `,
})
export class AdminDashboard {
  private readonly api = inject(AdminApi);
  protected readonly stats = signal<AdminStats | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly health = signal<AiHealth | null>(null);
  protected readonly healthError = signal<string | null>(null);

  constructor() {
    this.api.stats().subscribe({
      next: (s) => this.stats.set(s),
      error: (err: unknown) => this.error.set(errorMessage(err)),
    });
    this.loadHealth();
  }

  protected loadHealth(): void {
    this.health.set(null);
    this.healthError.set(null);
    this.api.aiHealth().subscribe({
      next: (h) => this.health.set(h),
      error: (err: unknown) => this.healthError.set(errorMessage(err)),
    });
  }
}
