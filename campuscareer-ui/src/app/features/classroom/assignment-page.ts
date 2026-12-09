import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ClassroomApi } from '../../core/api/classroom.api';
import { errorMessage } from '../../core/errors/error-message';
import { AssignmentResponse, SubmissionResponse } from '../../core/learning.models';

/** /classroom/assignments/:id : a student submits; the teacher reads submissions and grades them. */
@Component({
  selector: 'app-assignment-page',
  imports: [DatePipe, FormsModule, RouterLink],
  template: `
    @if (assignment(); as a) {
      <div class="page-header">
        <div>
          <a [routerLink]="['/classroom', a.classId]" class="small">&larr; Back to class</a>
          <h1>{{ a.title }}</h1>
          <p class="muted">
            {{ a.dueAt ? 'Due ' + (a.dueAt | date: 'medium') : 'No due date' }} &middot; {{ a.maxPoints }} points
          </p>
        </div>
        @if (a.submissionCount !== null) {
          <button type="button" class="btn btn-danger btn-small" (click)="deleteAssignment(a)">Delete assignment</button>
        }
      </div>
      @if (a.instructions) {
        <section class="card"><p class="pre-wrap" style="margin: 0">{{ a.instructions }}</p></section>
      }
    }

    @if (error()) {
      <p class="alert alert-error">{{ error() }}</p>
    }
    @if (info()) {
      <p class="alert alert-success">{{ info() }}</p>
    }

    <!-- ---------- student view ---------- -->
    @if (assignment()?.mine; as m) {
      <section class="card">
        <div class="card-title">
          <h2>My work</h2>
          <span class="badge status-{{ m.state }}">{{ m.state.replace('_', ' ') }}</span>
        </div>
        @if (m.state === 'GRADED') {
          <div class="stat">{{ m.points }}/{{ assignment()?.maxPoints }}</div>
          @if (m.feedback) {
            <p class="pre-wrap"><strong>Feedback:</strong> {{ m.feedback }}</p>
          }
          <p class="muted small">Graded work can no longer change.</p>
        } @else {
          @if (m.submittedAt) {
            <p class="muted small">Last submitted {{ m.submittedAt | date: 'medium' }}. You can submit again until it is graded.</p>
          }
          <div class="form">
            <div class="field">
              <label for="answer">Answer</label>
              <textarea id="answer" rows="6" [(ngModel)]="answerText"></textarea>
            </div>
            <div class="field">
              <label for="sfile">Attach a file (optional, 10 MB max)</label>
              <input id="sfile" type="file" (change)="pickFile($event)" />
            </div>
            <div class="form-actions">
              <button type="button" class="btn" [disabled]="busy()" (click)="submit()">
                {{ m.state === 'NOT_SUBMITTED' ? 'Submit' : 'Submit again' }}
              </button>
            </div>
          </div>
        }
      </section>
    }

    <!-- ---------- teacher view ---------- -->
    @if (assignment()?.submissionCount !== null && assignment()) {
      <h2 style="margin-top: 1.25rem">Submissions ({{ submissions().length }})</h2>
      @for (s of submissions(); track s.id) {
        <section class="card">
          <div class="card-title">
            <strong>{{ s.studentEmail }}</strong>
            <span class="row">
              @if (s.late) {
                <span class="badge status-LATE">LATE</span>
              }
              <span class="muted small">{{ s.submittedAt | date: 'medium' }}</span>
            </span>
          </div>
          @if (s.textAnswer) {
            <p class="pre-wrap">{{ s.textAnswer }}</p>
          }
          @if (s.fileName) {
            <button type="button" class="btn btn-small btn-ghost" (click)="download(s)">Download {{ s.fileName }}</button>
          }
          <div class="row" style="margin-top: 0.75rem">
            <input type="number" min="0" [max]="assignment()!.maxPoints" [(ngModel)]="points[s.id]" style="width: 6rem"
                   [attr.aria-label]="'Points for ' + s.studentEmail" />
            <span class="muted">/ {{ assignment()!.maxPoints }}</span>
            <input class="spacer" type="text" [(ngModel)]="feedback[s.id]" placeholder="Feedback"
                   [attr.aria-label]="'Feedback for ' + s.studentEmail" />
            <button type="button" class="btn btn-small" (click)="grade(s)">{{ s.gradedAt ? 'Update grade' : 'Grade' }}</button>
          </div>
        </section>
      } @empty {
        <p class="empty">No submissions yet.</p>
      }
    }
  `,
})
export class AssignmentPage {
  private readonly api = inject(ClassroomApi);
  private readonly id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));

  protected readonly assignment = signal<AssignmentResponse | null>(null);
  protected readonly submissions = signal<SubmissionResponse[]>([]);
  protected readonly error = signal<string | null>(null);
  protected readonly info = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected answerText = '';
  private file: File | null = null;
  protected points: Record<number, number | null> = {};
  protected feedback: Record<number, string> = {};

  constructor() {
    this.api.assignment(this.id).subscribe({
      next: (a) => {
        this.assignment.set(a);
        if (a.submissionCount !== null) this.loadSubmissions();
      },
      error: (e: unknown) => this.error.set(errorMessage(e)),
    });
  }

  private loadSubmissions(): void {
    this.api.submissions(this.id).subscribe({
      next: (list) => {
        this.submissions.set(list);
        for (const s of list) {
          this.points[s.id] = s.points;
          this.feedback[s.id] = s.feedback ?? '';
        }
      },
      error: (e: unknown) => this.error.set(errorMessage(e)),
    });
  }

  protected pickFile(event: Event): void {
    this.file = (event.target as HTMLInputElement).files?.[0] ?? null;
  }

  protected submit(): void {
    this.busy.set(true);
    this.error.set(null);
    this.info.set(null);
    this.api.submit(this.id, this.answerText.trim(), this.file).subscribe({
      next: () => {
        this.busy.set(false);
        this.info.set('Submitted.');
        this.api.assignment(this.id).subscribe((a) => this.assignment.set(a)); // refresh "my status"
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.error.set(errorMessage(e));
      },
    });
  }

  protected grade(s: SubmissionResponse): void {
    const pts = this.points[s.id];
    if (pts === null || pts === undefined) {
      this.error.set('Enter points first.');
      return;
    }
    this.api.grade(s.id, pts, this.feedback[s.id] ?? '').subscribe({
      next: (updated) => {
        this.submissions.update((list) => list.map((x) => (x.id === updated.id ? updated : x)));
        this.info.set(`Graded ${updated.studentEmail}: ${updated.points}.`);
        this.error.set(null);
      },
      error: (e: unknown) => this.error.set(errorMessage(e)),
    });
  }

  protected download(s: SubmissionResponse): void {
    this.api.downloadSubmission(s).subscribe({ error: (e: unknown) => this.error.set(errorMessage(e)) });
  }

  protected deleteAssignment(a: AssignmentResponse): void {
    if (!window.confirm(`Delete "${a.title}" and all its submissions?`)) return;
    this.api.deleteAssignment(a.id).subscribe({
      next: () => history.back(),
      error: (e: unknown) => this.error.set(errorMessage(e)),
    });
  }
}
