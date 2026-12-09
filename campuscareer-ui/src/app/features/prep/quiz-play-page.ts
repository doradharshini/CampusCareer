import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { PrepApi } from '../../core/api/prep.api';
import { errorMessage } from '../../core/errors/error-message';
import { AttemptView } from '../../core/learning.models';

/**
 * /prep/play/:quizId : take a quiz. The timer only helps the student: the server records the start
 * time and marks a late submit itself, so changing the browser clock changes nothing.
 */
@Component({
  selector: 'app-quiz-play-page',
  imports: [RouterLink],
  template: `
    @if (error()) {
      <p class="alert alert-error">{{ error() }}</p>
      <a routerLink="/prep" class="btn btn-ghost">Back to quizzes</a>
    }

    @if (attempt(); as a) {
      <div class="page-header">
        <div>
          <h1>{{ a.quizTitle }}</h1>
          <p class="muted">{{ answeredCount() }} of {{ a.questions.length }} answered</p>
        </div>
        <span class="badge" [class.status-DECLINED]="secondsLeft() < 60" [class.badge-ai]="secondsLeft() >= 60"
              style="font-size: 1.05rem" aria-live="polite">
          {{ secondsLeft() > 0 ? clock() : 'Time is up' }}
        </span>
      </div>

      @for (q of a.questions; track q.id; let i = $index) {
        <section class="card">
          <p><strong>{{ i + 1 }}.</strong> {{ q.text }}</p>
          <div class="stack" role="radiogroup" [attr.aria-label]="'Question ' + (i + 1)">
            @for (option of q.options; track $index; let j = $index) {
              <label class="field-check option" [class.chosen]="chosen()[q.id] === j">
                <input type="radio" [name]="'q' + q.id" [checked]="chosen()[q.id] === j" (change)="choose(q.id, j)" />
                <span>{{ option }}</span>
              </label>
            }
          </div>
        </section>
      }

      <div class="form-actions" style="margin-top: 1rem">
        <button type="button" class="btn" [disabled]="submitting()" (click)="submit()">Submit answers</button>
        <span class="muted small">Unanswered questions count as wrong.</span>
      </div>
    } @else if (!error()) {
      <p class="muted">Loading quiz...</p>
    }
  `,
  styles: `
    .option { padding: 0.5rem 0.7rem; border: 1px solid var(--border); border-radius: 10px; cursor: pointer; }
    .option.chosen { background: var(--primary-soft); border-color: var(--primary); }
  `,
})
export class QuizPlayPage {
  private readonly api = inject(PrepApi);
  private readonly router = inject(Router);
  private readonly quizId = Number(inject(ActivatedRoute).snapshot.paramMap.get('quizId'));

  protected readonly attempt = signal<AttemptView | null>(null);
  protected readonly chosen = signal<Record<number, number>>({});
  protected readonly error = signal<string | null>(null);
  protected readonly submitting = signal(false);
  private readonly now = signal(Date.now());

  protected readonly answeredCount = computed(() => Object.keys(this.chosen()).length);
  protected readonly secondsLeft = computed(() => {
    const a = this.attempt();
    return a ? Math.max(0, Math.floor((new Date(a.deadline).getTime() - this.now()) / 1000)) : 0;
  });
  protected readonly clock = computed(() => {
    const s = this.secondsLeft();
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  });

  constructor() {
    // Starting twice returns the same open attempt, so a page refresh keeps the original timer.
    this.api.start(this.quizId).subscribe({
      next: (a) => this.attempt.set(a),
      error: (e: unknown) => this.error.set(errorMessage(e)),
    });
    const timer = setInterval(() => this.now.set(Date.now()), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer)); // stop ticking when the page closes
  }

  protected choose(questionId: number, index: number): void {
    this.chosen.update((c) => ({ ...c, [questionId]: index }));
  }

  protected submit(): void {
    const a = this.attempt();
    if (!a) return;
    const unanswered = a.questions.length - this.answeredCount();
    if (unanswered > 0 && this.secondsLeft() > 0 && !window.confirm(`${unanswered} question(s) unanswered. Submit anyway?`)) return;
    this.submitting.set(true);
    const answers = a.questions.map((q) => ({ questionId: q.id, chosenIndex: this.chosen()[q.id] ?? null }));
    this.api.submit(a.attemptId, answers).subscribe({
      next: (r) => this.router.navigate(['/prep/attempts', r.attemptId]),
      error: (e: unknown) => {
        this.submitting.set(false);
        this.error.set(errorMessage(e));
      },
    });
  }
}
