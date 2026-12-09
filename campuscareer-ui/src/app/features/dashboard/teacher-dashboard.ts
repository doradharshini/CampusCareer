import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ClassroomApi } from '../../core/api/classroom.api';
import { PrepApi } from '../../core/api/prep.api';
import { errorMessage } from '../../core/errors/error-message';
import { ClassResponse, QuizSummary } from '../../core/learning.models';

/** TEACHER: my classes and my quizzes at a glance. */
@Component({
  selector: 'app-teacher-dashboard',
  imports: [RouterLink],
  template: `
    @if (error()) {
      <p class="alert alert-warning">{{ error() }} (Is classroom-prep-service running on port 8082?)</p>
    }
    <div class="grid-2">
      <section class="card">
        <div class="card-title">
          <h2>My classes</h2>
          <a routerLink="/classroom" class="btn btn-small btn-ghost">Open</a>
        </div>
        @for (c of classes(); track c.id) {
          <a class="row" [routerLink]="['/classroom', c.id]" style="margin-bottom: 0.4rem">
            <strong class="spacer">{{ c.name }}</strong>
            <span class="muted small">{{ c.studentCount }} students &middot; code {{ c.joinCode }}</span>
          </a>
        } @empty {
          <p class="muted">No classes yet. Create one in Classroom.</p>
        }
      </section>
      <section class="card">
        <div class="card-title">
          <h2>My quizzes</h2>
          <a routerLink="/prep/new" class="btn btn-small btn-ghost">New quiz</a>
        </div>
        @for (q of quizzes(); track q.id) {
          <a class="row" [routerLink]="['/prep/quizzes', q.id, 'results']" style="margin-bottom: 0.4rem">
            <strong class="spacer">{{ q.title }}</strong>
            <span class="badge status-{{ q.published }}">{{ q.published ? 'published' : 'draft' }}</span>
            <span class="muted small">{{ q.attemptCount }} attempts</span>
          </a>
        } @empty {
          <p class="muted">No quizzes yet.</p>
        }
      </section>
    </div>
  `,
})
export class TeacherDashboard {
  protected readonly classes = signal<ClassResponse[]>([]);
  protected readonly quizzes = signal<QuizSummary[]>([]);
  protected readonly error = signal<string | null>(null);

  constructor() {
    inject(ClassroomApi).listClasses().subscribe({ next: (c) => this.classes.set(c), error: (e: unknown) => this.error.set(errorMessage(e)) });
    inject(PrepApi).quizzes().subscribe({ next: (q) => this.quizzes.set(q), error: (e: unknown) => this.error.set(errorMessage(e)) });
  }
}
