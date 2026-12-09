import { Component, inject, signal } from '@angular/core';
import { FormArray, FormControl, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { PrepApi } from '../../core/api/prep.api';
import { errorMessage, fieldErrors } from '../../core/errors/error-message';
import { Difficulty, QuestionResponse } from '../../core/learning.models';
import { FieldError } from '../../shared/field-error';
import { PrepNav } from './prep-nav';

/** /prep/questions (TEACHER, ADMIN): the shared multiple-choice question bank. */
@Component({
  selector: 'app-question-bank-page',
  imports: [ReactiveFormsModule, FieldError, PrepNav],
  template: `
    <div class="page-header">
      <div>
        <h1>Question bank</h1>
        <p class="muted">Shared by all teachers. You can use any question in your quizzes, and edit only your own.</p>
      </div>
    </div>
    <app-prep-nav />

    @if (error()) {
      <p class="alert alert-error">{{ error() }}</p>
    }

    <section class="card">
      <h2>Add a question</h2>
      <form class="form" [formGroup]="form" (ngSubmit)="add()">
        <div class="form-row">
          <div class="field">
            <label for="subject">Subject *</label>
            <input id="subject" type="text" formControlName="subject" placeholder="DBMS" list="subjects" />
            <datalist id="subjects">@for (s of subjects(); track s) { <option [value]="s"></option> }</datalist>
            <app-field-error [control]="form.controls.subject" label="Subject" [server]="serverErrors()['subject']" />
          </div>
          <div class="field">
            <label for="topic">Topic *</label>
            <input id="topic" type="text" formControlName="topic" placeholder="Normalization" />
            <app-field-error [control]="form.controls.topic" label="Topic" />
          </div>
          <div class="field">
            <label for="difficulty">Difficulty</label>
            <select id="difficulty" formControlName="difficulty">
              @for (d of difficulties; track d) { <option [value]="d">{{ d }}</option> }
            </select>
          </div>
        </div>
        <div class="field">
          <label for="text">Question *</label>
          <textarea id="text" rows="2" formControlName="text"></textarea>
          <app-field-error [control]="form.controls.text" label="Question" />
        </div>
        <fieldset class="field" style="border: 0; padding: 0; margin: 0">
          <legend class="label">Options (pick the right one) *</legend>
          @for (c of options.controls; track $index; let i = $index) {
            <div class="row" style="margin-bottom: 0.35rem">
              <input type="radio" name="correct" [checked]="form.controls.correctIndex.value === i"
                     (change)="form.controls.correctIndex.setValue(i)" [attr.aria-label]="'Option ' + (i + 1) + ' is correct'" />
              <input class="spacer" type="text" [formControl]="c" [placeholder]="'Option ' + (i + 1)" />
              @if (options.length > 2) {
                <button type="button" class="btn btn-small btn-ghost" (click)="removeOption(i)" aria-label="Remove option">&times;</button>
              }
            </div>
          }
          @if (options.length < 6) {
            <button type="button" class="btn btn-small btn-ghost" (click)="addOption()" style="align-self: flex-start">Add option</button>
          }
        </fieldset>
        <div class="field">
          <label for="explanation">Explanation (shown after the quiz)</label>
          <textarea id="explanation" rows="2" formControlName="explanation"></textarea>
        </div>
        <div class="form-actions">
          <button type="submit" class="btn" [disabled]="saving()">Save question</button>
        </div>
      </form>
    </section>

    <div class="row" style="margin: 1rem 0 0.5rem">
      <label for="filter" class="label">Subject</label>
      <select id="filter" [value]="filter()" (change)="setFilter($any($event.target).value)">
        <option value="">All</option>
        @for (s of subjects(); track s) { <option [value]="s">{{ s }}</option> }
      </select>
      <span class="muted small">{{ questions().length }} questions</span>
    </div>

    @for (q of questions(); track q.id) {
      <section class="card">
        <div class="card-title">
          <span class="row">
            <span class="badge badge-muted">{{ q.subject }} &middot; {{ q.topic }}</span>
            <span class="badge badge-muted">{{ q.difficulty }}</span>
          </span>
          @if (q.canEdit) {
            <button type="button" class="btn btn-small btn-ghost" (click)="remove(q)">Delete</button>
          }
        </div>
        <p style="margin: 0.4rem 0">{{ q.text }}</p>
        <ol class="small" style="margin: 0; padding-left: 1.2rem">
          @for (o of q.options; track $index; let j = $index) {
            <li [style.fontWeight]="j === q.correctIndex ? 700 : 400">{{ o }} @if (j === q.correctIndex) { &#10003; }</li>
          }
        </ol>
      </section>
    } @empty {
      <p class="empty">No questions yet.</p>
    }
  `,
})
export class QuestionBankPage {
  private readonly api = inject(PrepApi);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly difficulties: Difficulty[] = ['EASY', 'MEDIUM', 'HARD'];
  protected readonly questions = signal<QuestionResponse[]>([]);
  protected readonly subjects = signal<string[]>([]);
  protected readonly filter = signal('');
  protected readonly error = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly serverErrors = signal<Record<string, string>>({});

  protected readonly form = this.fb.group({
    subject: ['', [Validators.required, Validators.maxLength(80)]],
    topic: ['', [Validators.required, Validators.maxLength(80)]],
    difficulty: this.fb.control<Difficulty>('EASY'),
    text: ['', [Validators.required, Validators.maxLength(2000)]],
    options: this.fb.array([this.option(), this.option(), this.option(), this.option()]),
    correctIndex: [0],
    explanation: [''],
  });

  protected get options(): FormArray<FormControl<string>> {
    return this.form.controls.options;
  }

  constructor() {
    this.load();
    this.api.subjects().subscribe((s) => this.subjects.set(s));
  }

  private option(): FormControl<string> {
    return this.fb.control('', [Validators.required, Validators.maxLength(300)]);
  }

  protected addOption(): void {
    this.options.push(this.option());
  }

  protected removeOption(i: number): void {
    this.options.removeAt(i);
    const correct = this.form.controls.correctIndex.value;
    if (correct >= this.options.length || correct === i) this.form.controls.correctIndex.setValue(0);
  }

  protected setFilter(subject: string): void {
    this.filter.set(subject);
    this.load();
  }

  private load(): void {
    this.api.questions(this.filter()).subscribe({
      next: (page) => this.questions.set(page.items),
      error: (e: unknown) => this.error.set(errorMessage(e)),
    });
  }

  protected add(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set('Fill in the subject, topic, question and every option.');
      return;
    }
    const v = this.form.getRawValue();
    this.saving.set(true);
    this.error.set(null);
    this.api
      .createQuestion({
        subject: v.subject.trim(),
        topic: v.topic.trim(),
        difficulty: v.difficulty,
        text: v.text.trim(),
        options: v.options.map((o) => o.trim()),
        correctIndex: v.correctIndex,
        explanation: v.explanation.trim() || null,
      })
      .subscribe({
        next: (q) => {
          this.saving.set(false);
          this.questions.update((list) => [q, ...list]);
          if (!this.subjects().includes(q.subject)) this.subjects.update((s) => [...s, q.subject].sort());
          // keep subject/topic for the next question: teachers usually add several on one topic
          this.form.patchValue({ text: '', explanation: '', correctIndex: 0 });
          this.options.controls.forEach((c) => c.reset(''));
          this.form.markAsUntouched();
        },
        error: (e: unknown) => {
          this.saving.set(false);
          this.error.set(errorMessage(e));
          this.serverErrors.set(fieldErrors(e));
        },
      });
  }

  protected remove(q: QuestionResponse): void {
    if (!window.confirm('Delete this question?')) return;
    this.api.deleteQuestion(q.id).subscribe({
      next: () => this.questions.update((list) => list.filter((x) => x.id !== q.id)),
      error: (e: unknown) => this.error.set(errorMessage(e)),
    });
  }
}
