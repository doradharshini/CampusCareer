import { Routes } from '@angular/router';
import { authGuard, guestGuard, roleGuard } from './core/auth/auth.guards';

/**
 * URL -> page table. `loadComponent` = lazy loading: the code for a page is downloaded
 * only the first time someone opens it, so the first screen loads fast.
 * Guards run before a page opens (see core/auth/auth.guards.ts).
 */
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },

  // ----- public pages -----
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login-page').then((m) => m.LoginPage),
  },
  {
    path: 'activate',
    loadComponent: () => import('./features/auth/activate-page').then((m) => m.ActivatePage),
  },

  // ----- logged-in pages, all inside the shell (sidebar + top bar) -----
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell').then((m) => m.Shell),
    children: [
      {
        path: 'dashboard',
        loadComponent: () => import('./features/dashboard/dashboard-page').then((m) => m.DashboardPage),
      },
      {
        path: 'profile',
        loadComponent: () => import('./features/profile/profile-edit-page').then((m) => m.ProfileEditPage),
      },
      {
        path: 'directory',
        loadComponent: () => import('./features/directory/directory-page').then((m) => m.DirectoryPage),
      },
      {
        path: 'people/:userId',
        loadComponent: () => import('./features/profile/profile-view-page').then((m) => m.ProfileViewPage),
      },
      {
        path: 'mentors',
        canActivate: [roleGuard(['STUDENT'])],
        loadComponent: () => import('./features/mentors/mentors-page').then((m) => m.MentorsPage),
      },
      {
        path: 'resume',
        canActivate: [roleGuard(['STUDENT', 'ALUMNI'])],
        loadComponent: () => import('./features/resume/resume-page').then((m) => m.ResumePage),
      },
      {
        path: 'referrals',
        canActivate: [roleGuard(['STUDENT', 'ALUMNI'])],
        loadComponent: () => import('./features/referrals/referrals-page').then((m) => m.ReferralsPage),
      },
      {
        path: 'referrals/new',
        canActivate: [roleGuard(['STUDENT'])],
        loadComponent: () => import('./features/referrals/referral-new-page').then((m) => m.ReferralNewPage),
      },
      {
        path: 'ask',
        loadComponent: () => import('./features/ask/ask-page').then((m) => m.AskPage),
      },
      // ----- Classroom and Prep (classroom-prep-service) -----
      {
        path: 'classroom',
        canActivate: [roleGuard(['STUDENT', 'TEACHER', 'ADMIN'])],
        children: [
          { path: '', loadComponent: () => import('./features/classroom/classes-page').then((m) => m.ClassesPage) },
          {
            path: 'assignments/:id',
            loadComponent: () => import('./features/classroom/assignment-page').then((m) => m.AssignmentPage),
          },
          { path: ':id', loadComponent: () => import('./features/classroom/class-detail-page').then((m) => m.ClassDetailPage) },
        ],
      },
      {
        path: 'prep',
        canActivate: [roleGuard(['STUDENT', 'TEACHER', 'ADMIN'])],
        children: [
          { path: '', loadComponent: () => import('./features/prep/quizzes-page').then((m) => m.QuizzesPage) },
          {
            path: 'play/:quizId',
            canActivate: [roleGuard(['STUDENT'])],
            loadComponent: () => import('./features/prep/quiz-play-page').then((m) => m.QuizPlayPage),
          },
          {
            path: 'attempts/:id',
            loadComponent: () => import('./features/prep/attempt-result-page').then((m) => m.AttemptResultPage),
          },
          {
            path: 'progress',
            canActivate: [roleGuard(['STUDENT'])],
            loadComponent: () => import('./features/prep/progress-page').then((m) => m.ProgressPage),
          },
          {
            path: 'interview',
            loadComponent: () => import('./features/prep/interview-page').then((m) => m.InterviewPage),
          },
          {
            path: 'new',
            canActivate: [roleGuard(['TEACHER', 'ADMIN'])],
            loadComponent: () => import('./features/prep/quiz-builder-page').then((m) => m.QuizBuilderPage),
          },
          {
            path: 'questions',
            canActivate: [roleGuard(['TEACHER', 'ADMIN'])],
            loadComponent: () => import('./features/prep/question-bank-page').then((m) => m.QuestionBankPage),
          },
          {
            path: 'quizzes/:id/results',
            canActivate: [roleGuard(['TEACHER', 'ADMIN'])],
            loadComponent: () => import('./features/prep/quiz-results-page').then((m) => m.QuizResultsPage),
          },
        ],
      },
      {
        path: 'notifications',
        loadComponent: () =>
          import('./features/notifications/notifications-page').then((m) => m.NotificationsPage),
      },
      {
        path: 'admin',
        canActivate: [roleGuard(['ADMIN'])],
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'users' },
          {
            path: 'users',
            loadComponent: () => import('./features/admin/admin-users-page').then((m) => m.AdminUsersPage),
          },
          {
            path: 'import',
            loadComponent: () => import('./features/admin/admin-import-page').then((m) => m.AdminImportPage),
          },
          {
            path: 'knowledge',
            loadComponent: () =>
              import('./features/admin/admin-knowledge-page').then((m) => m.AdminKnowledgePage),
          },
          {
            path: 'audit',
            loadComponent: () => import('./features/admin/admin-audit-page').then((m) => m.AdminAuditPage),
          },
          {
            path: 'ai-calls',
            loadComponent: () => import('./features/admin/admin-ai-calls-page').then((m) => m.AdminAiCallsPage),
          },
        ],
      },
    ],
  },

  // ----- anything else -----
  {
    path: '**',
    loadComponent: () => import('./features/not-found/not-found-page').then((m) => m.NotFoundPage),
  },
];
