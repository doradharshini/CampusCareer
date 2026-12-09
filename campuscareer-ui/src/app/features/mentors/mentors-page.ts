import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ResumeApi } from '../../core/api/resume.api';
import { errorMessage } from '../../core/errors/error-message';
import { MentorMatch } from '../../core/models';
import { initials, percent } from '../../shared/text';

/** /mentors (STUDENT): alumni ranked by how well they fit me, with the reasons. */
@Component({
  selector: 'app-mentors-page',
  imports: [RouterLink],
  template: `
    <div class="page-header">
      <div>
        <h1>Mentor matches</h1>
        <p class="muted">Alumni ranked by shared skills, profile similarity and department.</p>
      </div>
    </div>

    @if (needsProfile()) {
      <p class="alert alert-info">Create your profile with a few skills first. <a routerLink="/profile">Go to my profile</a></p>
    } @else if (error()) {
      <p class="alert alert-error">{{ error() }}</p>
    }
    @if (loading()) {
      <p class="muted">Finding mentors...</p>
    }

    <div class="stack">
      @for (m of matches(); track m.alumni.userId; let i = $index) {
        <article class="card">
          <div class="row" style="align-items: flex-start">
            <div class="avatar">{{ initials(m.alumni.fullName) }}</div>
            <div class="spacer">
              <strong>#{{ i + 1 }} {{ m.alumni.fullName }}</strong>
              <div class="muted small">
                {{ m.alumni.jobTitle }}{{ m.alumni.company ? ' at ' + m.alumni.company : '' }}
                {{ m.alumni.department ? ' · ' + m.alumni.department : '' }}
              </div>
            </div>
            <div style="min-width: 180px">
              <div class="row"><span class="small muted spacer">Match</span><strong>{{ pct(m.score) }}%</strong></div>
              <div class="bar"><span [style.width.%]="pct(m.score)"></span></div>
            </div>
          </div>

          <div class="form-row small" style="margin-top: 0.75rem">
            <div>Skills <div class="bar"><span [style.width.%]="pct(m.breakdown.skills)"></span></div></div>
            <div>Similarity <div class="bar"><span [style.width.%]="pct(m.breakdown.similarity)"></span></div></div>
            <div>Department <div class="bar"><span [style.width.%]="pct(m.breakdown.department)"></span></div></div>
          </div>

          @if (m.sharedSkills.length) {
            <div class="chips" style="margin-top: 0.75rem">
              @for (s of m.sharedSkills; track s) {
                <span class="chip chip-shared">{{ s }}</span>
              }
            </div>
          }
          @if (m.reasons.length) {
            <ul class="small" style="margin: 0.75rem 0 0; padding-left: 1.1rem">
              @for (r of m.reasons; track $index) {
                <li>{{ r }}</li>
              }
            </ul>
          }

          <div class="form-actions" style="margin-top: 0.75rem">
            <a class="btn btn-ghost btn-small" [routerLink]="['/people', m.alumni.userId]">View profile</a>
            @if (m.alumni.openToReferrals) {
              <a class="btn btn-small" routerLink="/referrals/new" [queryParams]="{ alumniId: m.alumni.userId }">Ask for referral</a>
            }
          </div>
        </article>
      } @empty {
        @if (!loading() && !error() && !needsProfile()) {
          <p class="empty">No matches yet. Add more skills to your profile.</p>
        }
      }
    </div>
  `,
})
export class MentorsPage {
  protected readonly initials = initials;
  protected readonly pct = percent;
  protected readonly matches = signal<MentorMatch[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly needsProfile = signal(false);

  constructor() {
    inject(ResumeApi)
      .mentorMatches(10)
      .subscribe({
        next: (m) => {
          this.matches.set(m);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.loading.set(false);
          if (err instanceof HttpErrorResponse && err.status === 400) this.needsProfile.set(true);
          else this.error.set(errorMessage(err));
        },
      });
  }
}
