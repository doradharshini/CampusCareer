import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ProfileApi } from '../../core/api/profile.api';
import { errorMessage } from '../../core/errors/error-message';
import { DirectoryEntry, PageResponse } from '../../core/models';
import { Pager } from '../../shared/pager';
import { initials } from '../../shared/text';

/** /directory : search alumni with filters and paging. */
@Component({
  selector: 'app-directory-page',
  imports: [ReactiveFormsModule, Pager],
  template: `
    <div class="page-header">
      <div>
        <h1>Alumni directory</h1>
        <p class="muted">Find alumni by name, skill, company or batch.</p>
      </div>
    </div>

    <form class="card form-row" [formGroup]="filters" (ngSubmit)="search(0)" style="align-items: end">
      <div class="field">
        <label for="q">Search</label>
        <input id="q" type="search" formControlName="q" placeholder="Name, headline, company, job title" />
      </div>
      <div class="field">
        <label for="skill">Skill</label>
        <input id="skill" type="text" formControlName="skill" placeholder="e.g. Java" />
      </div>
      <div class="field">
        <label for="company">Company</label>
        <input id="company" type="text" formControlName="company" />
      </div>
      <div class="field">
        <label for="year">Graduation year</label>
        <input id="year" type="number" formControlName="graduationYear" />
      </div>
      <div class="form-actions">
        <button type="submit" class="btn">Search</button>
        <button type="button" class="btn btn-ghost" (click)="reset()">Clear</button>
      </div>
    </form>

    @if (error()) {
      <p class="alert alert-error" style="margin-top: 1rem">{{ error() }}</p>
    }

    @if (result(); as r) {
      <div class="grid" style="margin-top: 1rem">
        @for (a of r.items; track a.userId) {
          <article class="card clickable" (click)="open(a)" (keydown.enter)="open(a)" tabindex="0">
            <div class="row">
              <div class="avatar">{{ initials(a.fullName) }}</div>
              <div class="spacer">
                <strong>{{ a.fullName }}</strong>
                <div class="muted small">{{ a.jobTitle }}{{ a.company ? ' at ' + a.company : '' }}</div>
              </div>
            </div>
            <p class="small" style="margin: 0.5rem 0">{{ a.headline }}</p>
            <div class="muted small">
              {{ a.department }}{{ a.graduationYear ? ' · ' + a.graduationYear : '' }}{{ a.location ? ' · ' + a.location : '' }}
            </div>
            <div class="chips" style="margin-top: 0.5rem">
              @for (s of a.skills.slice(0, 6); track s) {
                <span class="chip">{{ s }}</span>
              }
            </div>
            <div class="row" style="margin-top: 0.6rem">
              @if (a.openToMentoring) {
                <span class="badge status-true">Mentoring</span>
              }
              @if (a.openToReferrals) {
                <span class="badge status-REFERRED">Referrals</span>
              }
            </div>
          </article>
        } @empty {
          <p class="empty">No alumni match these filters.</p>
        }
      </div>
      <app-pager [page]="r.page" [totalPages]="r.totalPages" [totalItems]="r.totalItems" (pageChange)="search($event)" />
    } @else if (loading()) {
      <p class="muted">Loading...</p>
    }
  `,
})
export class DirectoryPage {
  private readonly api = inject(ProfileApi);
  private readonly router = inject(Router);
  protected readonly initials = initials;

  protected readonly filters = inject(NonNullableFormBuilder).group({
    q: [''],
    skill: [''],
    company: [''],
    graduationYear: [null as number | null],
  });

  protected readonly result = signal<PageResponse<DirectoryEntry> | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  constructor() {
    this.search(0);
  }

  protected search(page: number): void {
    this.loading.set(true);
    this.error.set(null);
    const f = this.filters.getRawValue();
    this.api
      .directory({
        q: f.q.trim(),
        skill: f.skill.trim(),
        company: f.company.trim(),
        graduationYear: f.graduationYear,
        page,
        size: 12,
      })
      .subscribe({
        next: (r) => {
          this.result.set(r);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.error.set(errorMessage(err));
          this.loading.set(false);
        },
      });
  }

  protected reset(): void {
    this.filters.reset();
    this.search(0);
  }

  protected open(a: DirectoryEntry): void {
    this.router.navigate(['/people', a.userId]);
  }
}
