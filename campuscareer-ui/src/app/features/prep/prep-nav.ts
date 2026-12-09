import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { SessionStore } from '../../core/auth/session.store';

/** Second row of tabs inside Prep. Students and teachers see different tools. */
@Component({
  selector: 'app-prep-nav',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <nav class="segmented" style="margin-bottom: 1rem" aria-label="Prep sections">
      @for (l of links(); track l.path) {
        <a class="segment" [routerLink]="l.path" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">{{ l.label }}</a>
      }
    </nav>
  `,
})
export class PrepNav {
  private readonly session = inject(SessionStore);
  protected readonly links = computed(() =>
    this.session.role() === 'STUDENT'
      ? [
          { path: '/prep', label: 'Quizzes' },
          { path: '/prep/progress', label: 'My progress' },
          { path: '/prep/interview', label: 'Interview practice' },
        ]
      : [
          { path: '/prep', label: 'Quizzes' },
          { path: '/prep/new', label: 'New quiz' },
          { path: '/prep/questions', label: 'Question bank' },
          { path: '/prep/interview', label: 'Interview questions' },
        ],
  );
}
