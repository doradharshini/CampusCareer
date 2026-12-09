import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PrepApi } from '../../core/api/prep.api';
import { errorMessage } from '../../core/errors/error-message';
import { AttemptResult } from '../../core/learning.models';

/** /prep/attempts/:id : score plus every question with the right answer and the explanation. */
@Component({
  selector: 'app-attempt-result-page',
  imports: [DatePipe, RouterLink],
  template: `
    @if (error()) {
      <p class="alert alert-error">{{ error() }}</p>
    }
    @if (result(); as r) {
      <div class="page-header">
        <div>
          <a routerLink="/prep" class="small">&larr; Quizzes</a>
          <h1>{{ r.quizTitle }}</h1>
          <p class="muted">{{ r.studentEmail }} &middot; submitted {{ r.submittedAt | date: 'medium' }}</p>
        </div>
      </div>

      <section class="card">
        <div class="row">
          <div>
            <div class="stat">{{ r.score }}/{{ r.total }}</div>
            <div class="stat-label">{{ r.percent }}%</div>
          </div>
          <div class="bar spacer"><span [style.width.%]="r.percent"></span></div>
          @if (r.late) {
            <span class="badge status-LATE">submitted after the time limit</span>
          }
        </div>
      </section>

      @for (q of r.questions; track q.id; let i = $index) {
        <section class="card">
          <div class="card-title">
            <p style="margin: 0"><strong>{{ i + 1 }}.</strong> {{ q.text }}</p>
            <span class="badge status-{{ q.correct }}">{{ q.correct ? 'correct' : q.chosenIndex === null ? 'skipped' : 'wrong' }}</span>
          </div>
          <ul class="options">
            @for (o of q.options; track $index; let j = $index) {
              <li [class.right]="j === q.correctIndex" [class.wrong]="j === q.chosenIndex && !q.correct">
                {{ o }}
                @if (j === q.correctIndex) { <strong>&#10003; right answer</strong> }
                @if (j === q.chosenIndex && !q.correct) { <strong>&#10007; your answer</strong> }
              </li>
            }
          </ul>
          @if (q.explanation) {
            <p class="muted small" style="margin: 0.4rem 0 0">Why: {{ q.explanation }}</p>
          }
        </section>
      }
      <a routerLink="/prep/progress" class="btn btn-ghost" style="margin-top: 1rem">See my progress</a>
    }
  `,
  styles: `
    .options { list-style: none; padding: 0; margin: 0.6rem 0 0; display: grid; gap: 0.35rem; }
    .options li { padding: 0.4rem 0.6rem; border-radius: 8px; border: 1px solid var(--border); }
    .options li.right { background: var(--success-soft); color: var(--success); border-color: transparent; }
    .options li.wrong { background: var(--danger-soft); color: var(--danger); border-color: transparent; }
  `,
})
export class AttemptResultPage {
  protected readonly result = signal<AttemptResult | null>(null);
  protected readonly error = signal<string | null>(null);

  constructor() {
    const id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));
    inject(PrepApi)
      .result(id)
      .subscribe({ next: (r) => this.result.set(r), error: (e: unknown) => this.error.set(errorMessage(e)) });
  }
}
