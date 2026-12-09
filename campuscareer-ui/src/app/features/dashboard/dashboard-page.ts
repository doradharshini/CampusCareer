import { Component, inject } from '@angular/core';
import { SessionStore } from '../../core/auth/session.store';
import { AdminDashboard } from './admin-dashboard';
import { AlumniDashboard } from './alumni-dashboard';
import { StudentDashboard } from './student-dashboard';
import { TeacherDashboard } from './teacher-dashboard';

/** Shows a different dashboard per role using the new @switch control flow. */
@Component({
  selector: 'app-dashboard-page',
  imports: [StudentDashboard, AlumniDashboard, AdminDashboard, TeacherDashboard],
  template: `
    <div class="page-header">
      <div>
        <h1>Dashboard</h1>
        <p class="muted">Welcome back, {{ session.user()?.email }}</p>
      </div>
    </div>
    @switch (session.role()) {
      @case ('STUDENT') {
        <app-student-dashboard />
      }
      @case ('ALUMNI') {
        <app-alumni-dashboard />
      }
      @case ('ADMIN') {
        <app-admin-dashboard />
      }
      @case ('TEACHER') {
        <app-teacher-dashboard />
      }
    }
  `,
})
export class DashboardPage {
  protected readonly session = inject(SessionStore);
}
