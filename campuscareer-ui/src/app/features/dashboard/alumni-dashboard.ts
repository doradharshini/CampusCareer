import { HttpErrorResponse } from '@angular/common/http';
import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProfileApi } from '../../core/api/profile.api';
import { ReferralApi } from '../../core/api/referral.api';
import { errorMessage } from '../../core/errors/error-message';
import { ProfileResponse, ReferralResponse } from '../../core/models';
import { initials } from '../../shared/text';

/** ALUMNI: pending referral requests (count + list) and a profile card. */
@Component({
  selector: 'app-alumni-dashboard',
  imports: [RouterLink, DatePipe],
  template: `
    <div class="grid-2">
      <section class="card">
        <div class="card-title">
          <h2>Pending referral requests</h2>
          <a routerLink="/referrals" class="btn btn-small btn-ghost">Open referrals</a>
        </div>
        @if (error()) {
          <p class="alert alert-error">{{ error() }}</p>
        }
        <div class="stat">{{ pending().length }}</div>
        <p class="stat-label">waiting for your answer</p>
        <ul class="stack" style="list-style: none; padding: 0; margin: 1rem 0 0">
          @for (r of pending().slice(0, 5); track r.id) {
            <li class="row">
              <div class="avatar">{{ initials(r.student.fullName) }}</div>
              <div class="spacer">
                <strong>{{ r.student.fullName }}</strong>
                <div class="muted small">{{ r.jobTitle }} at {{ r.company }} &middot; {{ r.createdAt | date: 'mediumDate' }}</div>
              </div>
            </li>
          } @empty {
            <li class="muted">No pending requests. Nice!</li>
          }
        </ul>
      </section>

      <section class="card">
        <div class="card-title">
          <h2>My profile</h2>
          <a routerLink="/profile" class="btn btn-small btn-ghost">Edit</a>
        </div>
        @if (profile(); as p) {
          <div class="row">
            <div class="avatar avatar-lg">{{ initials(p.fullName) }}</div>
            <div>
              <strong>{{ p.fullName }}</strong>
              <div class="muted small">{{ p.alumni?.jobTitle }} &middot; {{ p.alumni?.company }}</div>
              <div class="muted small">{{ p.headline }}</div>
            </div>
          </div>
          <div class="row" style="margin-top: 0.75rem">
            <span class="badge status-{{ !!p.alumni?.openToMentoring }}">
              {{ p.alumni?.openToMentoring ? 'Open to mentoring' : 'Not mentoring' }}
            </span>
            <span class="badge status-{{ !!p.alumni?.openToReferrals }}">
              {{ p.alumni?.openToReferrals ? 'Open to referrals' : 'Not giving referrals' }}
            </span>
          </div>
        } @else if (noProfile()) {
          <p class="alert alert-info">You have no profile yet. <a routerLink="/profile">Create your profile</a> so students can find you.</p>
        } @else {
          <p class="muted">Loading...</p>
        }
      </section>
    </div>
  `,
})
export class AlumniDashboard {
  protected readonly initials = initials;
  protected readonly pending = signal<ReferralResponse[]>([]);
  protected readonly error = signal<string | null>(null);
  protected readonly profile = signal<ProfileResponse | null>(null);
  protected readonly noProfile = signal(false);

  constructor() {
    inject(ReferralApi)
      .list('received', 'REQUESTED')
      .subscribe({
        next: (r) => this.pending.set(r),
        error: (err: unknown) => this.error.set(errorMessage(err)),
      });

    inject(ProfileApi)
      .getMine()
      .subscribe({
        next: (p) => this.profile.set(p),
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse && err.status === 404) this.noProfile.set(true);
          else this.error.set(errorMessage(err));
        },
      });
  }
}
