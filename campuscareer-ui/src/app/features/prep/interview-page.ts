import { Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { PrepApi } from '../../core/api/prep.api';
import { SessionStore } from '../../core/auth/session.store';
import { errorMessage } from '../../core/errors/error-message';
import { Difficulty, InterviewItem, InterviewStatus } from '../../core/learning.models';
import { FieldError } from '../../shared/field-error';
import { PrepNav } from './prep-nav';

/**
 * /prep/interview : common interview questions. Students answer in their head (or out loud), then
 * reveal the model answer and rate themselves. Teachers add questions.
 */
@Component({
  selector: 'app-interview-page',
  imports: [ReactiveFormsModule, FieldError, PrepNav],
  template: `
    <div class="page-header">
      <div>
        <h1>Interview practice</h1>
        @if (isStudent()) {
          <p class="muted">{{ counts().CONFIDENT }} confident &middot; {{ counts().PRACTICING }} practicing &middot; {{ counts().NOT_STARTED }} not started</p>
        } @else {
          <p class="muted">Questions students practise before placement interviews.</p>
        }
      </div>
    </div>
    <app-prep-nav />

    @if (error()) {
      <p class="alert alert-error">{{ error() }}</p>
    }

    @if (!isStudent()) {
      <section class="card">
        <h2>Add a question</h2>
        <form class="form" [formGroup]="form" (ngSubmit)="add()">
          <div class="form-row">
            <div class="field">
              <label for="category">Category *</label>
              <input id="category" type="text" formControlName="category" placeholder="Java, SQL, HR..." list="cats" />
              <datalist id="cats">@for (c of categories(); track c) { <option [value]="c"></option> }</datalist>
              <app-field-error [control]="form.controls.category" label="Category" />
            </div>
            <div class="field">
              <label for="idiff">Difficulty</label>
              <select id="idiff" formControlName="difficulty">
                @for (d of difficulties; track d) { <option [value]="d">{{ d }}</option> }
              </select>
            </div>
          </div>
          <div class="field">
            <label for="iq">Question *</label>
            <input id="iq" type="text" formControlName="question" />
            <app-field-error [control]="form.controls.question" label="Question" />
          </div>
          <div class="field">
            <label for="ia">Model answer</label>
            <textarea id="ia" rows="3" formControlName="modelAnswer"></textarea>
          </div>
          <div class="form-actions"><button type="submit" class="btn">Add</button></div>
        </form>
      </section>
    }

    <nav class="segmented" style="margin: 1rem 0" aria-label="Categories">
      <button type="button" class="segment" [class.active]="category() === ''" (click)="pick('')">All</button>
      @for (c of categories(); track c) {
        <button type="button" class="segment" [class.active]="category() === c" (click)="pick(c)">{{ c }}</button>
      }
    </nav>

    @for (q of items(); track q.id) {
      <section class="card">
        <div class="card-title">
          <span class="row">
            <span class="badge badge-muted">{{ q.category }}</span>
            <span class="badge badge-muted">{{ q.difficulty }}</span>
          </span>
          @if (q.canDelete) {
            <button type="button" class="btn btn-small btn-ghost" (click)="remove(q)">Delete</button>
          }
        </div>
        <p style="margin: 0.4rem 0"><strong>{{ q.question }}</strong></p>
        @if (q.modelAnswer) {
          @if (revealed().has(q.id) || !isStudent()) {
            <p class="pre-wrap muted">{{ q.modelAnswer }}</p>
          } @else {
            <button type="button" class="btn btn-small btn-ghost" (click)="reveal(q.id)">Show model answer</button>
          }
        }
        @if (isStudent()) {
          <div class="segmented" style="margin-top: 0.6rem" role="radiogroup" aria-label="How well do you know this?">
            @for (s of statuses; track s.value) {
              <button type="button" class="segment" [class.active]="q.status === s.value" (click)="setStatus(q, s.value)">{{ s.label }}</button>
            }
          </div>
        }
      </section>
    } @empty {
      <p class="empty">No questions yet.</p>
    }
  `,
})
export class InterviewPage {
  private readonly api = inject(PrepApi);
  private readonly session = inject(SessionStore);

  protected readonly difficulties: Difficulty[] = ['EASY', 'MEDIUM', 'HARD'];
  protected readonly statuses: { value: InterviewStatus; label: string }[] = [
    { value: 'NOT_STARTED', label: 'Not started' },
    { value: 'PRACTICING', label: 'Practicing' },
    { value: 'CONFIDENT', label: 'Confident' },
  ];
  protected readonly isStudent = computed(() => this.session.role() === 'STUDENT');
  protected readonly items = signal<InterviewItem[]>([]);
  protected readonly categories = signal<string[]>([]);
  protected readonly category = signal('');
  protected readonly revealed = signal(new Set<number>());
  protected readonly error = signal<string | null>(null);
  protected readonly counts = computed(() => {
    const c: Record<InterviewStatus, number> = { NOT_STARTED: 0, PRACTICING: 0, CONFIDENT: 0 };
    for (const q of this.items()) c[q.status ?? 'NOT_STARTED']++;
    return c;
  });

  protected readonly form = inject(NonNullableFormBuilder).group({
    category: ['', [Validators.required, Validators.maxLength(60)]],
    difficulty: ['EASY' as Difficulty],
    question: ['', [Validators.required, Validators.maxLength(2000)]],
    modelAnswer: [''],
  });

  constructor() {
    this.api.interviewCategories().subscribe((c) => this.categories.set(c));
    this.load();
  }

  protected pick(c: string): void {
    this.category.set(c);
    this.load();
  }

  private load(): void {
    this.api.interview(this.category()).subscribe({
      next: (list) => this.items.set(list),
      error: (e: unknown) => this.error.set(errorMessage(e)),
    });
  }

  protected reveal(id: number): void {
    this.revealed.update((s) => new Set(s).add(id));
  }

  protected setStatus(q: InterviewItem, status: InterviewStatus): void {
    this.api.setInterviewStatus(q.id, status).subscribe({
      next: (u) => this.items.update((list) => list.map((x) => (x.id === u.id ? u : x))),
      error: (e: unknown) => this.error.set(errorMessage(e)),
    });
  }

  protected add(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.api
      .createInterview({ category: v.category.trim(), difficulty: v.difficulty, question: v.question.trim(), modelAnswer: v.modelAnswer.trim() || null })
      .subscribe({
        next: (q) => {
          this.items.update((list) => [...list, q]);
          if (!this.categories().includes(q.category)) this.categories.update((c) => [...c, q.category].sort());
          this.form.patchValue({ question: '', modelAnswer: '' });
          this.form.markAsUntouched();
        },
        error: (e: unknown) => this.error.set(errorMessage(e)),
      });
  }

  protected remove(q: InterviewItem): void {
    if (!window.confirm('Delete this question?')) return;
    this.api.deleteInterview(q.id).subscribe({
      next: () => this.items.update((list) => list.filter((x) => x.id !== q.id)),
      error: (e: unknown) => this.error.set(errorMessage(e)),
    });
  }
}
