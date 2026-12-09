import { Component, input } from '@angular/core';
import { ParsedResume } from '../../core/models';
import { ModeBadge } from '../../shared/mode-badge';

/** Pretty view of a ParsedResume: header, skills chips, education and an experience timeline. */
@Component({
  selector: 'app-parsed-resume-view',
  imports: [ModeBadge],
  template: `
    @let p = parsed();
    <div class="row" style="margin-bottom: 0.75rem">
      <app-mode-badge [mode]="p.mode" />
      @if (p.totalYearsExperience != null) {
        <span class="badge">{{ p.totalYearsExperience }} yrs experience</span>
      }
    </div>

    <h3 style="margin: 0">{{ p.fullName || 'Name not found' }}</h3>
    @if (p.headline) {
      <p class="muted" style="margin: 0">{{ p.headline }}</p>
    }
    <p class="muted small">{{ p.email }}{{ p.email && p.phone ? ' · ' : '' }}{{ p.phone }}</p>
    @if (p.summary) {
      <p class="pre-wrap">{{ p.summary }}</p>
    }

    <h3>Skills</h3>
    <div class="chips">
      @for (s of p.skills; track s) {
        <span class="chip">{{ s }}</span>
      } @empty {
        <span class="muted">No skills found.</span>
      }
    </div>

    <h3 style="margin-top: 1.25rem">Experience</h3>
    @if (p.experience.length) {
      <ul class="timeline">
        @for (e of p.experience; track $index) {
          <li>
            <strong>{{ e.title }}</strong> &middot; {{ e.company }}
            <div class="muted small">{{ e.startDate || '?' }} &ndash; {{ e.endDate || 'present' }}</div>
            @if (e.summary) {
              <div class="small">{{ e.summary }}</div>
            }
          </li>
        }
      </ul>
    } @else {
      <p class="muted">No experience found.</p>
    }

    <h3 style="margin-top: 1rem">Education</h3>
    @for (ed of p.education; track $index) {
      <div style="margin-bottom: 0.5rem">
        <strong>{{ ed.degree }}</strong>
        <div class="muted small">{{ ed.institution }}{{ ed.year ? ' · ' + ed.year : '' }}</div>
      </div>
    } @empty {
      <p class="muted">No education found.</p>
    }
  `,
})
export class ParsedResumeView {
  readonly parsed = input.required<ParsedResume>();
}
