import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PrepApi } from '../../core/api/prep.api';
import { SessionStore } from '../../core/auth/session.store';
import { errorMessage } from '../../core/errors/error-message';
import { QuizSummary } from '../../core/learning.models';
import { PrepNav } from './prep-nav';

/** /prep : students see quizzes they can take; teachers see quizzes they made (publish, results). */
@Component({
  selector: 'app-quizzes-page',
  imports: [RouterLink, PrepNav],
  template: `
    <div class="page-header">
      <div>
        <h1>Prep</h1>
        <p class="muted">{{ isStudent() ? 'Practice quizzes for exams. Your score is saved and builds your progress.' : 'Quizzes you created. Students only see published ones.' }}</p>
      </div>
    </div>
    <app-prep-nav />

    @if (error()) {
      <p class="alert alert-error">{{ error() }}</p>
    }

    <div class="grid">
      @for (q of quizzes(); track q.id) {
        <section class="card">
          <div class="card-title">
            <h2 style="margin: 0">{{ q.title }}</h2>
            @if (q.canManage) {
              <span class="badge status-{{ q.published }}">{{ q.published ? 'published' : 'draft' }}</span>
            }
          </div>
          <p class="muted small" style="margin: 0.25rem 0 0.6rem">
            {{ q.subject || 'General' }} &middot; {{ q.questionCount }} questions &middot; {{ q.timeLimitMinutes }} min
            @if (q.className) { &middot; class {{ q.className }} } @else { &middot; open to all }
          </p>

          @if (isStudent()) {
            @if (q.bestPercent !== null) {
              <div class="row">
                <div class="bar spacer"><span [style.width.%]="q.bestPercent"></span></div>
                <strong>best {{ q.bestPercent }}%</strong>
              </div>
            }
            <div class="row" style="margin-top: 0.6rem">
              <a class="btn btn-small" [routerLink]="['/prep/play', q.id]">
                {{ q.openAttemptId ? 'Continue' : q.attemptCount > 0 ? 'Try again' : 'Start' }}
              </a>
              @if (q.attemptCount > 0) {
                <span class="muted small">{{ q.attemptCount }} attempt(s)</span>
              }
            </div>
          } @else {
            <div class="row">
              <button type="button" class="btn btn-small btn-ghost" (click)="togglePublish(q)">{{ q.published ? 'Unpublish' : 'Publish' }}</button>
              <a class="btn btn-small btn-ghost" [routerLink]="['/prep/quizzes', q.id, 'results']">Results ({{ q.attemptCount }})</a>
              <span class="spacer"></span>
              @if (q.attemptCount === 0) {
                <button type="button" class="btn btn-small btn-danger" (click)="remove(q)">Delete</button>
              }
            </div>
          }
        </section>
      } @empty {
        <p class="empty">{{ loading() ? 'Loading...' : isStudent() ? 'No quizzes available yet.' : 'No quizzes yet. Use "New quiz".' }}</p>
      }
    </div>
  `,
})
export class QuizzesPage {
  private readonly api = inject(PrepApi);
  private readonly session = inject(SessionStore);
  protected readonly isStudent = computed(() => this.session.role() === 'STUDENT');
  protected readonly quizzes = signal<QuizSummary[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  constructor() {
    this.api.quizzes().subscribe({
      next: (q) => {
        this.quizzes.set(q);
        this.loading.set(false);
      },
      error: (e: unknown) => {
        this.error.set(errorMessage(e));
        this.loading.set(false);
      },
    });
  }

  protected togglePublish(q: QuizSummary): void {
    this.api.setPublished(q.id, !q.published).subscribe({
      next: (u) => this.quizzes.update((list) => list.map((x) => (x.id === u.id ? u : x))),
      error: (e: unknown) => this.error.set(errorMessage(e)),
    });
  }

  protected remove(q: QuizSummary): void {
    if (!window.confirm(`Delete "${q.title}"?`)) return;
    this.api.deleteQuiz(q.id).subscribe({
      next: () => this.quizzes.update((list) => list.filter((x) => x.id !== q.id)),
      error: (e: unknown) => this.error.set(errorMessage(e)),
    });
  }
}
