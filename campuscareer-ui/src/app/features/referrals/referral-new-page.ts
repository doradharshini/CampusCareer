import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, input, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { EMPTY, catchError, filter, switchMap } from 'rxjs';
import { ProfileApi } from '../../core/api/profile.api';
import { ReferralApi } from '../../core/api/referral.api';
import { errorMessage, fieldErrors } from '../../core/errors/error-message';
import { ProfileResponse } from '../../core/models';
import { FieldError } from '../../shared/field-error';
import { ModeBadge } from '../../shared/mode-badge';

/** /referrals/new?alumniId=.. (STUDENT): write a referral request, optionally drafted by AI. */
@Component({
  selector: 'app-referral-new-page',
  imports: [ReactiveFormsModule, RouterLink, FieldError, ModeBadge],
  templateUrl: './referral-new-page.html',
})
export class ReferralNewPage {
  private readonly referralApi = inject(ReferralApi);
  private readonly profileApi = inject(ProfileApi);
  private readonly router = inject(Router);

  /** ?alumniId= query param. */
  readonly alumniId = input<string>();

  protected readonly alumnus = signal<ProfileResponse | null>(null);
  protected readonly alumnusError = signal<string | null>(null);
  protected readonly drafting = signal(false);
  protected readonly draftMode = signal<string | null>(null);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly serverErrors = signal<Record<string, string>>({});

  protected readonly form = inject(NonNullableFormBuilder).group({
    alumniId: [null as number | null, Validators.required],
    company: ['', [Validators.required, Validators.maxLength(120)]],
    jobTitle: ['', [Validators.required, Validators.maxLength(120)]],
    jobUrl: ['', Validators.pattern(/^https?:\/\/.+/)],
    note: ['', Validators.maxLength(500)],
    message: ['', [Validators.required, Validators.minLength(20), Validators.maxLength(2000)]],
  });

  constructor() {
    // Prefill alumniId from the URL.
    toObservable(this.alumniId)
      .pipe(filter((id): id is string => !!id))
      .subscribe((id) => this.form.controls.alumniId.setValue(Number(id)));

    // Whenever alumniId changes (URL or typing), show who that is.
    this.form.controls.alumniId.valueChanges
      .pipe(
        switchMap((id) => {
          this.alumnus.set(null);
          this.alumnusError.set(null);
          if (!id) return EMPTY;
          return this.profileApi.get(id).pipe(
            catchError((err: unknown) => {
              this.alumnusError.set(errorMessage(err));
              return EMPTY;
            }),
          );
        }),
      )
      .subscribe((p) => {
        this.alumnus.set(p);
        if (p.role !== 'ALUMNI') this.alumnusError.set('This person is not an alumnus.');
        if (p.alumni?.company && !this.form.controls.company.value) {
          this.form.controls.company.setValue(p.alumni.company);
        }
      });
  }

  /** POST /api/referrals/draft : AI writes a polite message; the student can edit it. */
  protected draft(): void {
    const { alumniId, company, jobTitle, jobUrl, note } = this.form.getRawValue();
    if (!alumniId || !company || !jobTitle) {
      this.form.controls.company.markAsTouched();
      this.form.controls.jobTitle.markAsTouched();
      this.error.set('Fill in alumnus, company and job title before drafting.');
      return;
    }
    this.drafting.set(true);
    this.error.set(null);
    this.referralApi
      .draft({ alumniId, company, jobTitle, jobUrl: jobUrl || null, note: note || null })
      .subscribe({
        next: (res) => {
          this.drafting.set(false);
          this.draftMode.set(res.mode);
          this.form.controls.message.setValue(res.message);
          this.form.controls.message.markAsDirty();
        },
        error: (err: unknown) => {
          this.drafting.set(false);
          this.error.set(errorMessage(err));
        },
      });
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { alumniId, company, jobTitle, jobUrl, message } = this.form.getRawValue();
    this.submitting.set(true);
    this.error.set(null);
    this.serverErrors.set({});
    this.referralApi
      .create({ alumniId: alumniId!, company, jobTitle, jobUrl: jobUrl || null, message })
      .subscribe({
        next: () => this.router.navigate(['/referrals']),
        error: (err: unknown) => {
          this.submitting.set(false);
          this.error.set(
            err instanceof HttpErrorResponse && err.status === 409
              ? 'You already have an open request to this alumnus.'
              : errorMessage(err),
          );
          this.serverErrors.set(fieldErrors(err));
        },
      });
  }
}
