import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PrepApi } from '../../core/api/prep.api';
import { errorMessage } from '../../core/errors/error-message';
import { AttemptSummary, QuizDetail } from '../../core/learning.models';

/** /prep/quizzes/:id/results (quiz owner): every submitted attempt and the class average. */
@Component({
  selector: 'app-quiz-results-page',
  imports: [DatePipe, RouterLink],
  template: `
    <div class="page-header">
      <div>
        <a routerLink="/prep" class="small">&larr; Quizzes</a>
        <h1>{{ detail()?.quiz?.title ?? 'Results' }}</h1>
        <p class="muted">{{ results().length }} submitted &middot; average {{ average() }}%</p>
      </div>
    </div>
    @if (error()) {
      <p class="alert alert-error">{{ error() }}</p>
    }
    <div class="card" style="padding: 0">
      <div class="table-wrap">
        <table>
          <thead><tr><th>Student</th><th>Score</th><th>Submitted</th><th></th></tr></thead>
          <tbody>
            @for (r of results(); track r.attemptId) {
              <tr>
                <td>{{ r.studentEmail }}</td>
                <td>{{ r.score }}/{{ r.total }} ({{ r.percent }}%) @if (r.late) { <span class="badge status-LATE">late</span> }</td>
                <td>{{ r.submittedAt | date: 'medium' }}</td>
                <td><a [routerLink]="['/prep/attempts', r.attemptId]">Answers</a></td>
              </tr>
            } @empty {
              <tr><td colspan="4" class="empty">Nobody has submitted yet.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class QuizResultsPage {
  protected readonly detail = signal<QuizDetail | null>(null);
  protected readonly results = signal<AttemptSummary[]>([]);
  protected readonly error = signal<string | null>(null);
  protected readonly average = computed(() => {
    const r = this.results();
    return r.length ? Math.round(r.reduce((sum, x) => sum + (x.percent ?? 0), 0) / r.length) : 0;
  });

  constructor() {
    const api = inject(PrepApi);
    const id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));
    api.quiz(id).subscribe({ next: (d) => this.detail.set(d), error: (e: unknown) => this.error.set(errorMessage(e)) });
    api.quizResults(id).subscribe({ next: (r) => this.results.set(r), error: (e: unknown) => this.error.set(errorMessage(e)) });
  }
}
