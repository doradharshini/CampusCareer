import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ClassroomApi } from '../../core/api/classroom.api';
import { errorMessage } from '../../core/errors/error-message';
import {
  AnnouncementResponse,
  AssignmentResponse,
  ClassResponse,
  LessonResponse,
  StudentResponse,
} from '../../core/learning.models';
import { FieldError } from '../../shared/field-error';
import { fileSize } from '../../shared/text';

type Tab = 'stream' | 'lessons' | 'assignments' | 'students';

/** /classroom/:id : one class. Tabs: stream (announcements), lessons, assignments, students (teacher). */
@Component({
  selector: 'app-class-detail-page',
  imports: [DatePipe, ReactiveFormsModule, RouterLink, FieldError],
  template: `
    @if (klass(); as c) {
      <div class="page-header">
        <div>
          <a routerLink="/classroom" class="small">&larr; All classes</a>
          <h1>{{ c.name }}</h1>
          <p class="muted">{{ c.subject || 'No subject' }} &middot; {{ c.teacherEmail }} &middot; {{ c.studentCount }} students</p>
        </div>
        @if (c.canManage) {
          <div class="row">
            <span class="badge badge-ai" style="font-size: 0.95rem">Code {{ c.joinCode }}</span>
            <button type="button" class="btn btn-small btn-ghost" (click)="resetCode()">New code</button>
          </div>
        }
      </div>
      @if (c.description) {
        <p class="pre-wrap">{{ c.description }}</p>
      }

      <nav class="segmented" style="margin-bottom: 1rem" aria-label="Class sections">
        @for (t of tabs(); track t.id) {
          <button type="button" class="segment" [class.active]="tab() === t.id" (click)="tab.set(t.id)">{{ t.label }}</button>
        }
      </nav>
    }

    @if (error()) {
      <p class="alert alert-error">{{ error() }}</p>
    }

    @switch (tab()) {
      @case ('stream') {
        @if (klass()?.canManage) {
          <section class="card">
            <form class="row" [formGroup]="announceForm" (ngSubmit)="announce()">
              <input class="spacer" type="text" formControlName="message" placeholder="Announce something to the class" aria-label="Announcement" />
              <button type="submit" class="btn" [disabled]="announceForm.invalid">Post</button>
            </form>
          </section>
        }
        @for (a of announcements(); track a.id) {
          <section class="card">
            <div class="card-title">
              <strong>{{ a.authorEmail }}</strong>
              <span class="muted small">{{ a.createdAt | date: 'medium' }}</span>
            </div>
            <p class="pre-wrap" style="margin: 0.25rem 0 0">{{ a.message }}</p>
            @if (klass()?.canManage) {
              <button type="button" class="btn btn-small btn-ghost" style="margin-top: 0.5rem" (click)="deleteAnnouncement(a)">Delete</button>
            }
          </section>
        } @empty {
          <p class="empty">No announcements yet.</p>
        }
      }

      @case ('lessons') {
        @if (klass()?.canManage) {
          <section class="card">
            <h2>Post a lesson</h2>
            <form class="form" [formGroup]="lessonForm" (ngSubmit)="addLesson()">
              <div class="field">
                <label for="ltitle">Title *</label>
                <input id="ltitle" type="text" formControlName="title" placeholder="Unit 1: Normalization" />
                <app-field-error [control]="lessonForm.controls.title" label="Title" />
              </div>
              <div class="field">
                <label for="lbody">Text</label>
                <textarea id="lbody" rows="4" formControlName="body"></textarea>
              </div>
              <div class="form-row">
                <div class="field">
                  <label for="llink">Link (http or https)</label>
                  <input id="llink" type="url" formControlName="linkUrl" placeholder="https://..." />
                </div>
                <div class="field">
                  <label for="lfile">File (PDF, slides, docs, images, zip; 10 MB max)</label>
                  <input id="lfile" type="file" (change)="pickLessonFile($event)" />
                </div>
              </div>
              <div class="form-actions">
                <button type="submit" class="btn" [disabled]="busy()">Post lesson</button>
              </div>
            </form>
          </section>
        }
        @for (l of lessons(); track l.id) {
          <section class="card">
            <div class="card-title">
              <h2 style="margin: 0">{{ l.title }}</h2>
              <span class="muted small">{{ l.createdAt | date: 'mediumDate' }}</span>
            </div>
            @if (l.body) {
              <p class="pre-wrap">{{ l.body }}</p>
            }
            <div class="row">
              @if (l.linkUrl) {
                <a [href]="l.linkUrl" target="_blank" rel="noopener noreferrer" class="btn btn-small btn-ghost">Open link</a>
              }
              @if (l.fileName) {
                <button type="button" class="btn btn-small btn-ghost" (click)="downloadLesson(l)">
                  Download {{ l.fileName }} ({{ size(l.fileSize ?? 0) }})
                </button>
              }
              <span class="spacer"></span>
              @if (klass()?.canManage) {
                <button type="button" class="btn btn-small btn-danger" (click)="deleteLesson(l)">Delete</button>
              }
            </div>
          </section>
        } @empty {
          <p class="empty">No lessons yet.</p>
        }
      }

      @case ('assignments') {
        @if (klass()?.canManage) {
          <section class="card">
            <h2>New assignment</h2>
            <form class="form" [formGroup]="assignmentForm" (ngSubmit)="addAssignment()">
              <div class="form-row">
                <div class="field">
                  <label for="atitle">Title *</label>
                  <input id="atitle" type="text" formControlName="title" />
                  <app-field-error [control]="assignmentForm.controls.title" label="Title" />
                </div>
                <div class="field">
                  <label for="adue">Due</label>
                  <input id="adue" type="datetime-local" formControlName="dueAt" />
                </div>
                <div class="field">
                  <label for="apoints">Max points</label>
                  <input id="apoints" type="number" min="1" max="1000" formControlName="maxPoints" />
                  <app-field-error [control]="assignmentForm.controls.maxPoints" label="Max points" />
                </div>
              </div>
              <div class="field">
                <label for="ainstr">Instructions</label>
                <textarea id="ainstr" rows="3" formControlName="instructions"></textarea>
              </div>
              <div class="form-actions">
                <button type="submit" class="btn" [disabled]="busy()">Create assignment</button>
              </div>
            </form>
          </section>
        }
        <div class="card" style="padding: 0">
          <div class="table-wrap">
            <table>
              <thead>
                <tr><th>Assignment</th><th>Due</th><th>Points</th><th>{{ klass()?.canManage ? 'Submissions' : 'My status' }}</th></tr>
              </thead>
              <tbody>
                @for (a of assignments(); track a.id) {
                  <tr>
                    <td><a [routerLink]="['/classroom/assignments', a.id]">{{ a.title }}</a></td>
                    <td>{{ a.dueAt ? (a.dueAt | date: 'medium') : 'No due date' }}</td>
                    <td>{{ a.maxPoints }}</td>
                    <td>
                      @if (a.mine; as m) {
                        <span class="badge status-{{ m.state }}">{{ m.state.replace('_', ' ') }}</span>
                        @if (m.points !== null) {
                          <strong>&nbsp;{{ m.points }}/{{ a.maxPoints }}</strong>
                        }
                      } @else {
                        {{ a.submissionCount }}
                      }
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="4" class="empty">No assignments yet.</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      @case ('students') {
        <div class="card" style="padding: 0">
          <div class="table-wrap">
            <table>
              <thead><tr><th>Student</th><th>Joined</th><th></th></tr></thead>
              <tbody>
                @for (s of students(); track s.studentId) {
                  <tr>
                    <td>{{ s.email }}</td>
                    <td>{{ s.joinedAt | date: 'mediumDate' }}</td>
                    <td><button type="button" class="btn btn-small btn-ghost" (click)="removeStudent(s)">Remove</button></td>
                  </tr>
                } @empty {
                  <tr><td colspan="3" class="empty">No students yet. Share the join code {{ klass()?.joinCode }}.</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }
    }
  `,
})
export class ClassDetailPage {
  private readonly api = inject(ClassroomApi);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly classId = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));

  protected readonly size = fileSize;
  protected readonly tab = signal<Tab>('stream');
  protected readonly klass = signal<ClassResponse | null>(null);
  protected readonly announcements = signal<AnnouncementResponse[]>([]);
  protected readonly lessons = signal<LessonResponse[]>([]);
  protected readonly assignments = signal<AssignmentResponse[]>([]);
  protected readonly students = signal<StudentResponse[]>([]);
  protected readonly error = signal<string | null>(null);
  protected readonly busy = signal(false);
  private lessonFile: File | null = null;

  protected readonly announceForm = this.fb.group({ message: ['', [Validators.required, Validators.maxLength(2000)]] });
  protected readonly lessonForm = this.fb.group({
    title: ['', [Validators.required, Validators.maxLength(200)]],
    body: [''],
    linkUrl: [''],
  });
  protected readonly assignmentForm = this.fb.group({
    title: ['', [Validators.required, Validators.maxLength(200)]],
    instructions: [''],
    dueAt: [''],
    maxPoints: [100, [Validators.required, Validators.min(1), Validators.max(1000)]],
  });

  protected tabs(): { id: Tab; label: string }[] {
    const list: { id: Tab; label: string }[] = [
      { id: 'stream', label: 'Stream' },
      { id: 'lessons', label: 'Lessons' },
      { id: 'assignments', label: 'Assignments' },
    ];
    if (this.klass()?.canManage) list.push({ id: 'students', label: 'Students' });
    return list;
  }

  constructor() {
    this.api.getClass(this.classId).subscribe({
      next: (c) => {
        this.klass.set(c);
        if (c.canManage) this.api.students(this.classId).subscribe((s) => this.students.set(s));
      },
      error: (err: unknown) => this.fail(err),
    });
    this.api.announcements(this.classId).subscribe({ next: (a) => this.announcements.set(a), error: (e: unknown) => this.fail(e) });
    this.api.lessons(this.classId).subscribe({ next: (l) => this.lessons.set(l), error: (e: unknown) => this.fail(e) });
    this.api.assignments(this.classId).subscribe({ next: (a) => this.assignments.set(a), error: (e: unknown) => this.fail(e) });
  }

  protected resetCode(): void {
    if (!window.confirm('Make a new join code? The old code stops working; students already in stay in.')) return;
    this.api.resetJoinCode(this.classId).subscribe({ next: (c) => this.klass.set(c), error: (e: unknown) => this.fail(e) });
  }

  protected announce(): void {
    const message = this.announceForm.getRawValue().message.trim();
    if (!message) return;
    this.api.announce(this.classId, message).subscribe({
      next: (a) => {
        this.announcements.update((list) => [a, ...list]);
        this.announceForm.reset();
      },
      error: (e: unknown) => this.fail(e),
    });
  }

  protected deleteAnnouncement(a: AnnouncementResponse): void {
    this.api.deleteAnnouncement(a.id).subscribe({
      next: () => this.announcements.update((list) => list.filter((x) => x.id !== a.id)),
      error: (e: unknown) => this.fail(e),
    });
  }

  protected pickLessonFile(event: Event): void {
    this.lessonFile = (event.target as HTMLInputElement).files?.[0] ?? null;
  }

  protected addLesson(): void {
    if (this.lessonForm.invalid) {
      this.lessonForm.markAllAsTouched();
      return;
    }
    const v = this.lessonForm.getRawValue();
    this.busy.set(true);
    this.error.set(null);
    this.api
      .createLesson(this.classId, { title: v.title.trim(), body: v.body.trim(), linkUrl: v.linkUrl.trim(), file: this.lessonFile })
      .subscribe({
        next: (l) => {
          this.busy.set(false);
          this.lessons.update((list) => [l, ...list]);
          this.lessonForm.reset();
          this.lessonFile = null;
        },
        error: (e: unknown) => {
          this.busy.set(false);
          this.fail(e);
        },
      });
  }

  protected downloadLesson(l: LessonResponse): void {
    this.api.downloadLesson(l).subscribe({ error: (e: unknown) => this.fail(e) });
  }

  protected deleteLesson(l: LessonResponse): void {
    if (!window.confirm(`Delete "${l.title}"?`)) return;
    this.api.deleteLesson(l.id).subscribe({
      next: () => this.lessons.update((list) => list.filter((x) => x.id !== l.id)),
      error: (e: unknown) => this.fail(e),
    });
  }

  protected addAssignment(): void {
    if (this.assignmentForm.invalid) {
      this.assignmentForm.markAllAsTouched();
      return;
    }
    const v = this.assignmentForm.getRawValue();
    this.busy.set(true);
    this.api
      .createAssignment(this.classId, {
        title: v.title.trim(),
        instructions: v.instructions.trim() || null,
        // datetime-local has no time zone; new Date() reads it as local time, toISOString() sends UTC
        dueAt: v.dueAt ? new Date(v.dueAt).toISOString() : null,
        maxPoints: v.maxPoints,
      })
      .subscribe({
        next: (a) => {
          this.busy.set(false);
          this.assignments.update((list) => [a, ...list]);
          this.assignmentForm.reset();
        },
        error: (e: unknown) => {
          this.busy.set(false);
          this.fail(e);
        },
      });
  }

  protected removeStudent(s: StudentResponse): void {
    if (!window.confirm(`Remove ${s.email} from this class?`)) return;
    this.api.removeStudent(this.classId, s.studentId).subscribe({
      next: () => this.students.update((list) => list.filter((x) => x.studentId !== s.studentId)),
      error: (e: unknown) => this.fail(e),
    });
  }

  private fail(err: unknown): void {
    this.error.set(errorMessage(err));
  }
}
