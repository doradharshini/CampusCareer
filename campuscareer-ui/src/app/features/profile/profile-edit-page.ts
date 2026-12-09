import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ProfileApi } from '../../core/api/profile.api';
import { SessionStore } from '../../core/auth/session.store';
import { errorMessage, fieldErrors } from '../../core/errors/error-message';
import { ProfileResponse, UpdateProfileRequest } from '../../core/models';
import { ChipInput } from '../../shared/chip-input';
import { FieldError } from '../../shared/field-error';

/** /profile: view and edit MY profile (PUT /api/profiles/me creates or updates). */
@Component({
  selector: 'app-profile-edit-page',
  imports: [ReactiveFormsModule, FieldError, ChipInput],
  templateUrl: './profile-edit-page.html',
})
export class ProfileEditPage {
  private readonly api = inject(ProfileApi);
  private readonly session = inject(SessionStore);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly isAlumni = computed(() => this.session.role() === 'ALUMNI');
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly isNew = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly saved = signal(false);
  protected readonly serverErrors = signal<Record<string, string>>({});

  /** Skills live in a signal (edited by <app-chip-input>), the rest in the reactive form. */
  protected readonly skills = signal<string[]>([]);

  protected readonly form = this.fb.group({
    fullName: ['', [Validators.required, Validators.maxLength(120)]],
    headline: ['', Validators.maxLength(200)],
    bio: ['', Validators.maxLength(2000)],
    department: [''],
    // `as number | null` tells TypeScript this control may also hold null.
    graduationYear: [null as number | null, [Validators.min(1950), Validators.max(2100)]],
    linkedinUrl: ['', Validators.pattern(/^https?:\/\/.+/)],
    alumni: this.fb.group({
      company: [''],
      jobTitle: [''],
      location: [''],
      yearsExperience: [null as number | null, [Validators.min(0), Validators.max(60)]],
      openToMentoring: [false],
      openToReferrals: [false],
    }),
  });

  constructor() {
    this.api.getMine().subscribe({
      next: (p) => {
        this.fill(p);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        if (err instanceof HttpErrorResponse && err.status === 404) {
          this.isNew.set(true); // no profile yet: show an empty form
        } else {
          this.error.set(errorMessage(err));
        }
      },
    });
  }

  protected save(): void {
    this.saved.set(false);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    this.serverErrors.set({});

    this.api.saveMine(this.toRequest()).subscribe({
      next: (p) => {
        this.fill(p);
        this.isNew.set(false);
        this.saving.set(false);
        this.saved.set(true);
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.error.set(errorMessage(err));
        this.serverErrors.set(fieldErrors(err));
      },
    });
  }

  private fill(p: ProfileResponse): void {
    this.form.patchValue({
      fullName: p.fullName ?? '',
      headline: p.headline ?? '',
      bio: p.bio ?? '',
      department: p.department ?? '',
      graduationYear: p.graduationYear,
      linkedinUrl: p.linkedinUrl ?? '',
    });
    if (p.alumni) {
      this.form.controls.alumni.patchValue({
        company: p.alumni.company ?? '',
        jobTitle: p.alumni.jobTitle ?? '',
        location: p.alumni.location ?? '',
        yearsExperience: p.alumni.yearsExperience,
        openToMentoring: p.alumni.openToMentoring,
        openToReferrals: p.alumni.openToReferrals,
      });
    }
    this.skills.set(p.skills ?? []);
  }

  /** Empty strings become null so the backend stores "no value" instead of "". */
  private toRequest(): UpdateProfileRequest {
    const v = this.form.getRawValue();
    const blank = (s: string) => (s.trim() === '' ? null : s.trim());
    return {
      fullName: v.fullName.trim(),
      headline: blank(v.headline),
      bio: blank(v.bio),
      department: blank(v.department),
      graduationYear: v.graduationYear || null,
      linkedinUrl: blank(v.linkedinUrl),
      skills: this.skills(),
      alumni: this.isAlumni()
        ? {
            company: blank(v.alumni.company),
            jobTitle: blank(v.alumni.jobTitle),
            location: blank(v.alumni.location),
            yearsExperience: v.alumni.yearsExperience ?? null,
            openToMentoring: v.alumni.openToMentoring,
            openToReferrals: v.alumni.openToReferrals,
          }
        : null,
    };
  }
}
