import { Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ClassroomApi } from '../../core/api/classroom.api';
import { PrepApi } from '../../core/api/prep.api';
import { errorMessage } from '../../core/errors/error-message';
import { ClassResponse, QuestionResponse } from '../../core/learning.models';
import { FieldError } from '../../shared/field-error';
import { PrepNav } from './prep-nav';

/** /prep/new (TEACHER, ADMIN): pick questions from the bank, set a time limit, optionally limit to one class. */
@Component({
  selector: 'app-quiz-builder-page',
  imports: [ReactiveFormsModule, FieldError, PrepNav],
  template: `
    <div class="page-header">
      <div>
        <h1>New quiz</h1>
        <p class="muted">It starts as a draft. Publish it from the Quizzes tab when it is ready.</p>
      </div>
    </div>
    <app-prep-nav />

    @if (error()) {
      <p class="alert alert-error">{{ error() }}</p>
    }

    <section class="card">
      <form class="form" [formGroup]="form" (ngSubmit)="save()">
        <div class="form-row">
          <div class="field">
            <label for="title">Title *</label>
            <input id="title" type="text" formControlName="title" placeholder="Unit 1 check" />
            <app-field-error [control]="form.controls.title" label="Title" />
          </div>
          <div class="field">
            <label for="subject">Subject</label>
            <input id="subject" type="text" formControlName="subject" />
          </div>
          <div class="field">
            <label for="time">Time limit (minutes) *</label>
            <input id="time" type="number" min="1" max="180" formControlName="timeLimitMinutes" />
            <app-field-error [control]="form.controls.timeLimitMinutes" label="Time limit" />
          </div>
          <div class="field">
            <label for="class">Who can take it</label>
            <select id="class" formControlName="classId">
              <option [ngValue]="null">Every student</option>
              @for (c of classes(); track c.id) { <option [ngValue]="c.id">Only class {{ c.name }}</option> }
            </select>
          </div>
        </div>
        <div class="form-actions">
          <button type="submit" class="btn" [disabled]="saving() || selected().length === 0">
            Create quiz with {{ selected().length }} question(s)
          </button>
        </div>
      </form>
    </section>

    <div class="row" style="margin: 1rem 0 0.5rem">
      <label for="filter" class="label">Show subject</label>
      <select id="filter" (change)="subjectFilter.set($any($event.target).value)">
        <option value="">All</option>
        @for (s of subjects(); track s) { <option [value]="s">{{ s }}</option> }
      </select>
    </div>

    <div class="card" style="padding: 0">
      @for (q of visible(); track q.id) {
        <label class="pick" [class.on]="isSelected(q.id)">
          <input type="checkbox" [checked]="isSelected(q.id)" (change)="toggle(q.id)" />
          <span class="spacer">{{ q.text }}</span>
          <span class="badge badge-muted">{{ q.subject }} &middot; {{ q.topic }}</span>
          @if (isSelected(q.id)) { <strong>#{{ selected().indexOf(q.id) + 1 }}</strong> }
        </label>
      } @empty {
        <p class="empty">The question bank is empty. Add questions first.</p>
      }
    </div>
  `,
  styles: `
    .pick { display: flex; gap: 0.6rem; align-items: center; padding: 0.6rem 1rem; border-bottom: 1px solid var(--border); cursor: pointer; }
    .pick:last-child { border-bottom: 0; }
    .pick.on { background: var(--primary-soft); }
  `,
})
export class QuizBuilderPage {
  private readonly prep = inject(PrepApi);
  private readonly router = inject(Router);

  protected readonly questions = signal<QuestionResponse[]>([]);
  protected readonly classes = signal<ClassResponse[]>([]);
  protected readonly selected = signal<number[]>([]); // order of ticking = order in the quiz
  protected readonly subjectFilter = signal('');
  protected readonly error = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly subjects = computed(() => [...new Set(this.questions().map((q) => q.subject))].sort());
  protected readonly visible = computed(() =>
    this.subjectFilter() ? this.questions().filter((q) => q.subject === this.subjectFilter()) : this.questions(),
  );

  protected readonly form = inject(NonNullableFormBuilder).group({
    title: ['', [Validators.required, Validators.maxLength(200)]],
    subject: [''],
    timeLimitMinutes: [10, [Validators.required, Validators.min(1), Validators.max(180)]],
    classId: [null as number | null],
  });

  constructor() {
    this.prep.questions('', 0, 100).subscribe({
      next: (p) => this.questions.set(p.items),
      error: (e: unknown) => this.error.set(errorMessage(e)),
    });
    inject(ClassroomApi)
      .listClasses()
      .subscribe((c) => this.classes.set(c.filter((x) => x.canManage)));
  }

  protected isSelected(id: number): boolean {
    return this.selected().includes(id);
  }

  protected toggle(id: number): void {
    this.selected.update((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.saving.set(true);
    this.error.set(null);
    this.prep
      .createQuiz({
        title: v.title.trim(),
        subject: v.subject.trim() || null,
        classId: v.classId,
        timeLimitMinutes: v.timeLimitMinutes,
        questionIds: this.selected(),
      })
      .subscribe({
        next: () => this.router.navigateByUrl('/prep'),
        error: (e: unknown) => {
          this.saving.set(false);
          this.error.set(errorMessage(e));
        },
      });
  }
}
