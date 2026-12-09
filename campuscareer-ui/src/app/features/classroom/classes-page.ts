import { Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ClassroomApi } from '../../core/api/classroom.api';
import { SessionStore } from '../../core/auth/session.store';
import { errorMessage } from '../../core/errors/error-message';
import { ClassResponse } from '../../core/learning.models';
import { FieldError } from '../../shared/field-error';

/** /classroom : my classes. Teachers create a class; students join one with a code. */
@Component({
  selector: 'app-classes-page',
  imports: [ReactiveFormsModule, RouterLink, FieldError],
  template: `
    <div class="page-header">
      <div>
        <h1>Classroom</h1>
        <p class="muted">
          @if (isTeacher()) { Classes you teach. Share the join code with your students. }
          @else if (isStudent()) { Classes you joined. Ask your teacher for a join code. }
          @else { All classes. }
        </p>
      </div>
    </div>

    @if (error()) {
      <p class="alert alert-error">{{ error() }}</p>
    }

    @if (isStudent()) {
      <section class="card">
        <h2>Join a class</h2>
        <form class="row" [formGroup]="joinForm" (ngSubmit)="join()">
          <input type="text" formControlName="code" placeholder="Join code, e.g. K7QM2PX" maxlength="12"
                 style="max-width: 16rem; text-transform: uppercase" aria-label="Join code" />
          <button type="submit" class="btn" [disabled]="busy()">Join</button>
        </form>
      </section>
    }

    @if (isTeacher()) {
      <section class="card">
        <h2>Create a class</h2>
        <form class="form" [formGroup]="createForm" (ngSubmit)="create()">
          <div class="form-row">
            <div class="field">
              <label for="name">Name *</label>
              <input id="name" type="text" formControlName="name" placeholder="Database Systems" />
              <app-field-error [control]="createForm.controls.name" label="Name" />
            </div>
            <div class="field">
              <label for="subject">Subject</label>
              <input id="subject" type="text" formControlName="subject" placeholder="DBMS" />
            </div>
          </div>
          <div class="field">
            <label for="description">Description</label>
            <textarea id="description" rows="2" formControlName="description"></textarea>
          </div>
          <div class="form-actions">
            <button type="submit" class="btn" [disabled]="busy()">Create class</button>
          </div>
        </form>
      </section>
    }

    <div class="grid" style="margin-top: 1rem">
      @for (c of classes(); track c.id) {
        <a class="card clickable" [routerLink]="['/classroom', c.id]" style="text-decoration: none; color: inherit">
          <div class="card-title">
            <h2 style="margin: 0">{{ c.name }}</h2>
            @if (c.subject) {
              <span class="badge badge-muted">{{ c.subject }}</span>
            }
          </div>
          <p class="muted small" style="margin: 0.25rem 0">{{ c.teacherEmail }}</p>
          <div class="stat">{{ c.studentCount }}</div>
          <div class="stat-label">students</div>
          @if (c.joinCode) {
            <p class="small" style="margin-top: 0.5rem">Join code <strong>{{ c.joinCode }}</strong></p>
          }
        </a>
      } @empty {
        <p class="empty">{{ loading() ? 'Loading...' : emptyText() }}</p>
      }
    </div>
  `,
})
export class ClassesPage {
  private readonly api = inject(ClassroomApi);
  private readonly router = inject(Router);
  private readonly session = inject(SessionStore);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly classes = signal<ClassResponse[]>([]);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly isTeacher = computed(() => this.session.role() === 'TEACHER');
  protected readonly isStudent = computed(() => this.session.role() === 'STUDENT');
  protected readonly emptyText = computed(() =>
    this.isTeacher() ? 'No classes yet. Create your first one above.' : this.isStudent() ? 'You have not joined a class yet.' : 'No classes yet.',
  );

  protected readonly joinForm = this.fb.group({ code: ['', [Validators.required, Validators.maxLength(12)]] });
  protected readonly createForm = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(120)]],
    subject: ['', Validators.maxLength(80)],
    description: ['', Validators.maxLength(2000)],
  });

  constructor() {
    this.api.listClasses().subscribe({
      next: (list) => {
        this.classes.set(list);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(errorMessage(err));
        this.loading.set(false);
      },
    });
  }

  protected join(): void {
    if (this.joinForm.invalid) return;
    this.run(this.api.join(this.joinForm.getRawValue().code.trim()));
  }

  protected create(): void {
    if (this.createForm.invalid) {
      this.createForm.markAllAsTouched();
      return;
    }
    const v = this.createForm.getRawValue();
    this.run(this.api.createClass({ name: v.name.trim(), subject: v.subject.trim() || null, description: v.description.trim() || null }));
  }

  /** Join or create, then open the class page. */
  private run(request: ReturnType<ClassroomApi['join']>): void {
    this.busy.set(true);
    this.error.set(null);
    request.subscribe({
      next: (c) => this.router.navigate(['/classroom', c.id]),
      error: (err: unknown) => {
        this.busy.set(false);
        this.error.set(errorMessage(err));
      },
    });
  }
}
