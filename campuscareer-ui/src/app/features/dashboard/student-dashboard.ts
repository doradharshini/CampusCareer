import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProfileApi } from '../../core/api/profile.api';
import { ReferralApi } from '../../core/api/referral.api';
import { ResumeApi } from '../../core/api/resume.api';
import { errorMessage } from '../../core/errors/error-message';
import { MentorMatch, ProfileResponse, ReferralResponse, ReferralStatus } from '../../core/models';
import { percent } from '../../shared/text';
import { profileCompleteness } from '../profile/profile-completeness';

const STATUSES: ReferralStatus[] = ['REQUESTED', 'ACCEPTED', 'REFERRED', 'DECLINED', 'WITHDRAWN', 'EXPIRED'];

/** STUDENT: profile completeness, top 3 mentor matches, referral counts by status. */
@Component({
  selector: 'app-student-dashboard',
  imports: [RouterLink],
  template: `
    <div class="grid-2">
      <section class="card">
        <div class="card-title">
          <h2>Profile completeness</h2>
          <a routerLink="/profile" class="btn btn-small btn-ghost">Edit profile</a>
        </div>
        @if (profileLoaded()) {
          <div class="stat">{{ completeness().percent }}%</div>
          <div class="bar" style="margin: 0.5rem 0 0.75rem"><span [style.width.%]="completeness().percent"></span></div>
          @if (completeness().missing.length) {
            <p class="muted small">Missing: {{ completeness().missing.join(', ') }}</p>
          } @else {
            <p class="muted small">Great, your profile is complete.</p>
          }
        } @else {
          <p class="muted">Loading...</p>
        }
      </section>

      <section class="card">
        <div class="card-title">
          <h2>My referral requests</h2>
          <a routerLink="/referrals" class="btn btn-small btn-ghost">Open</a>
        </div>
        @if (referralError()) {
          <p class="alert alert-error">{{ referralError() }}</p>
        }
        <div class="grid" style="grid-template-columns: repeat(3, 1fr)">
          @for (s of statuses; track s) {
            <div>
              <div class="stat">{{ counts()[s] }}</div>
              <span class="badge status-{{ s }}">{{ s }}</span>
            </div>
          }
        </div>
      </section>
    </div>

    <section class="card" style="margin-top: 1rem">
      <div class="card-title">
        <h2>Top mentor matches</h2>
        <a routerLink="/mentors" class="btn btn-small btn-ghost">See all</a>
      </div>
      @if (matchError()) {
        <p class="alert alert-warning">{{ matchError() }}</p>
      }
      <div class="grid">
        @for (m of matches(); track m.alumni.userId) {
          <a class="card clickable" [routerLink]="['/people', m.alumni.userId]" style="text-decoration: none; color: inherit">
            <strong>{{ m.alumni.fullName }}</strong>
            <p class="muted small" style="margin: 0">{{ m.alumni.jobTitle }} &middot; {{ m.alumni.company }}</p>
            <div class="row" style="margin-top: 0.5rem">
              <div class="bar spacer"><span [style.width.%]="pct(m.score)"></span></div>
              <strong>{{ pct(m.score) }}%</strong>
            </div>
          </a>
        } @empty {
          @if (!matchError()) {
            <p class="muted">No matches yet.</p>
          }
        }
      </div>
    </section>
  `,
})
export class StudentDashboard {
  private readonly profileApi = inject(ProfileApi);
  private readonly resumeApi = inject(ResumeApi);
  private readonly referralApi = inject(ReferralApi);

  protected readonly statuses = STATUSES;
  protected readonly pct = percent;

  protected readonly profile = signal<ProfileResponse | null>(null);
  protected readonly profileLoaded = signal(false);
  protected readonly completeness = computed(() => profileCompleteness(this.profile()));

  protected readonly matches = signal<MentorMatch[]>([]);
  protected readonly matchError = signal<string | null>(null);

  private readonly referrals = signal<ReferralResponse[]>([]);
  protected readonly referralError = signal<string | null>(null);

  /** { REQUESTED: 2, ACCEPTED: 0, ... } recomputed whenever referrals() changes. */
  protected readonly counts = computed(() => {
    const counts = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<ReferralStatus, number>;
    for (const r of this.referrals()) counts[r.status]++;
    return counts;
  });

  constructor() {
    this.profileApi.getMine().subscribe({
      next: (p) => {
        this.profile.set(p);
        this.profileLoaded.set(true);
      },
      error: () => this.profileLoaded.set(true), // 404 = no profile yet -> 0%
    });

    this.resumeApi.mentorMatches(3).subscribe({
      next: (m) => this.matches.set(m),
      error: (err: unknown) =>
        this.matchError.set(
          err instanceof HttpErrorResponse && err.status === 400
            ? 'Create your profile (with skills) to get mentor matches.'
            : errorMessage(err),
        ),
    });

    this.referralApi.list('sent').subscribe({
      next: (r) => this.referrals.set(r),
      error: (err: unknown) => this.referralError.set(errorMessage(err)),
    });
  }
}
