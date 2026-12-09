import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, of, switchMap, tap } from 'rxjs';
import { ProfileApi } from '../../core/api/profile.api';
import { SessionStore } from '../../core/auth/session.store';
import { errorMessage } from '../../core/errors/error-message';
import { ProfileResponse } from '../../core/models';
import { initials } from '../../shared/text';

/** /people/:userId : read-only profile of someone else. */
@Component({
  selector: 'app-profile-view-page',
  imports: [RouterLink],
  template: `
    <p><a routerLink="/directory">&larr; Back to directory</a></p>
    @if (error()) {
      <p class="alert alert-error">{{ error() }}</p>
    }
    @if (profile(); as p) {
      <section class="card">
        <div class="row" style="align-items: flex-start">
          <div class="avatar avatar-lg">{{ initials(p.fullName) }}</div>
          <div class="spacer">
            <h1 style="margin: 0">{{ p.fullName }}</h1>
            <p class="muted" style="margin: 0">{{ p.headline }}</p>
            <div class="row small" style="margin-top: 0.4rem">
              <span class="badge role-{{ p.role }}">{{ p.role }}</span>
              @if (p.department) {
                <span class="muted">{{ p.department }}</span>
              }
              @if (p.graduationYear) {
                <span class="muted">&middot; Class of {{ p.graduationYear }}</span>
              }
              @if (p.email) {
                <span class="muted">&middot; {{ p.email }}</span>
              }
            </div>
          </div>
          @if (canAskReferral()) {
            <a class="btn" routerLink="/referrals/new" [queryParams]="{ alumniId: p.userId }">Ask for referral</a>
          }
        </div>

        @if (p.alumni; as a) {
          <div class="grid" style="margin-top: 1rem">
            <div><span class="label">Company</span><div>{{ a.company || '-' }}</div></div>
            <div><span class="label">Job title</span><div>{{ a.jobTitle || '-' }}</div></div>
            <div><span class="label">Location</span><div>{{ a.location || '-' }}</div></div>
            <div><span class="label">Experience</span><div>{{ a.yearsExperience ?? '-' }} years</div></div>
          </div>
          <div class="row" style="margin-top: 0.75rem">
            <span class="badge status-{{ a.openToMentoring }}">{{ a.openToMentoring ? 'Open to mentoring' : 'Not mentoring' }}</span>
            <span class="badge status-{{ a.openToReferrals }}">{{ a.openToReferrals ? 'Open to referrals' : 'Not giving referrals' }}</span>
          </div>
        }

        @if (p.bio) {
          <h3 style="margin-top: 1.25rem">About</h3>
          <p class="pre-wrap" style="margin: 0">{{ p.bio }}</p>
        }

        <h3 style="margin-top: 1.25rem">Skills</h3>
        <div class="chips">
          @for (s of p.skills; track s) {
            <span class="chip">{{ s }}</span>
          } @empty {
            <span class="muted">No skills listed.</span>
          }
        </div>

        @if (p.linkedinUrl) {
          <p style="margin-top: 1rem"><a [href]="p.linkedinUrl" target="_blank" rel="noopener">LinkedIn profile &nearr;</a></p>
        }
      </section>
    } @else if (!error()) {
      <p class="muted">Loading...</p>
    }
  `,
})
export class ProfileViewPage {
  private readonly api = inject(ProfileApi);
  private readonly session = inject(SessionStore);
  protected readonly initials = initials;

  /** The :userId route parameter, delivered as an input (withComponentInputBinding). */
  readonly userId = input.required<string>();

  protected readonly profile = signal<ProfileResponse | null>(null);
  protected readonly error = signal<string | null>(null);

  protected readonly canAskReferral = computed(
    () => this.session.role() === 'STUDENT' && !!this.profile()?.alumni?.openToReferrals,
  );

  constructor() {
    // toObservable turns the input signal into a stream; switchMap cancels the old request
    // if the user jumps to another person before it finishes.
    toObservable(this.userId)
      .pipe(
        tap(() => {
          this.profile.set(null);
          this.error.set(null);
        }),
        switchMap((id) =>
          this.api.get(Number(id)).pipe(
            catchError((err: unknown) => {
              this.error.set(errorMessage(err));
              return of(null);
            }),
          ),
        ),
      )
      .subscribe((p) => this.profile.set(p));
  }
}
