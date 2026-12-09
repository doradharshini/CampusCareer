import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PrepApi } from '../../core/api/prep.api';
import { errorMessage } from '../../core/errors/error-message';
import { AttemptSummary, ProgressResponse } from '../../core/learning.models';
import { PrepNav } from './prep-nav';

/** /prep/progress (STUDENT): accuracy per subject and topic, weak topics, attempt history. */
@Component({
  selector: 'app-progress-page',
  imports: [DatePipe, RouterLink, PrepNav],
  template: `
    <div class="page-header">
      <div>
        <h1>My progress</h1>
        <p class="muted">Built from every quiz you submitted. A topic is "weak" after 3+ answers below 60%.</p>
      </div>
    </div>
    <app-prep-nav />

    @if (error()) {
      <p class="alert alert-error">{{ error() }}</p>
    }

    @if (progress(); as p) {
      <div class="grid">
        <section class="card"><div class="stat">{{ p.quizzesTaken }}</div><div class="stat-label">quizzes taken</div></section>
        <section class="card"><div class="stat">{{ p.questionsAnswered }}</div><div class="stat-label">questions answered</div></section>
        <section class="card"><div class="stat">{{ pct(p.accuracy) }}%</div><div class="stat-label">overall accuracy</div></section>
      </div>

      <section class="card" style="margin-top: 1rem">
        <h2>Revise these first</h2>
        @for (t of p.weakTopics; track t.subject + t.topic) {
          <div class="row" style="margin-bottom: 0.4rem">
            <span class="badge status-DECLINED">{{ pct(t.accuracy) }}%</span>
            <strong>{{ t.topic }}</strong> <span class="muted small">({{ t.subject }}, {{ t.correct }}/{{ t.answered }})</span>
          </div>
        } @empty {
          <p class="muted">No weak topics right now. {{ p.questionsAnswered === 0 ? 'Take a quiz to get started.' : 'Nice work.' }}</p>
        }
      </section>

      <section class="card" style="margin-top: 1rem">
        <h2>By topic</h2>
        @for (t of p.topics; track t.subject + t.topic) {
          <div class="row" style="margin-bottom: 0.45rem">
            <span style="width: 12rem">{{ t.subject }} &middot; {{ t.topic }}</span>
            <div class="bar spacer"><span [style.width.%]="pct(t.accuracy)"></span></div>
            <strong style="width: 3.5rem; text-align: right">{{ pct(t.accuracy) }}%</strong>
          </div>
        } @empty {
          <p class="muted">Nothing yet.</p>
        }
      </section>
    }

    <section class="card" style="margin-top: 1rem; padding: 0">
      <div class="table-wrap">
        <table>
          <thead><tr><th>Quiz</th><th>Score</th><th>When</th><th></th></tr></thead>
          <tbody>
            @for (a of attempts(); track a.attemptId) {
              <tr>
                <td>{{ a.quizTitle }}</td>
                <td>
                  @if (a.status === 'SUBMITTED') { {{ a.score }}/{{ a.total }} ({{ a.percent }}%) } @else { <span class="badge badge-muted">in progress</span> }
                </td>
                <td>{{ a.startedAt | date: 'medium' }}</td>
                <td>
                  @if (a.status === 'SUBMITTED') {
                    <a [routerLink]="['/prep/attempts', a.attemptId]">Review</a>
                  } @else {
                    <a [routerLink]="['/prep/play', a.quizId]">Continue</a>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="4" class="empty">No attempts yet.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </section>
  `,
})
export class ProgressPage {
  private readonly api = inject(PrepApi);
  protected readonly progress = signal<ProgressResponse | null>(null);
  protected readonly attempts = signal<AttemptSummary[]>([]);
  protected readonly error = signal<string | null>(null);
  protected readonly pct = (v: number) => Math.round(v * 100);

  constructor() {
    this.api.progress().subscribe({ next: (p) => this.progress.set(p), error: (e: unknown) => this.error.set(errorMessage(e)) });
    this.api.myAttempts().subscribe({ next: (a) => this.attempts.set(a), error: (e: unknown) => this.error.set(errorMessage(e)) });
  }
}
