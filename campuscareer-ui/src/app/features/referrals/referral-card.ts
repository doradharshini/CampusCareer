import { DatePipe } from '@angular/common';
import { Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ReferralApi } from '../../core/api/referral.api';
import { errorMessage } from '../../core/errors/error-message';
import { ReferralAction, ReferralResponse } from '../../core/models';

const ACTION_LABELS: Record<ReferralAction, string> = {
  ACCEPT: 'Accept',
  DECLINE: 'Decline',
  REFER: 'Mark as referred',
  WITHDRAW: 'Withdraw',
};

/**
 * One referral request. The buttons come from `allowedActions`, which the SERVER computes
 * for the caller and the current status, so the UI never guesses the rules.
 * Clicking a button opens a small inline form for an optional note, then confirms.
 */
@Component({
  selector: 'app-referral-card',
  imports: [DatePipe, FormsModule],
  template: `
    @let r = referral();
    <article class="card">
      <div class="row">
        <span class="badge status-{{ r.status }}">{{ r.status }}</span>
        <strong class="spacer">{{ r.jobTitle }} at {{ r.company }}</strong>
        <span class="muted small">{{ r.createdAt | date: 'medium' }}</span>
      </div>

      <div class="form-row small" style="margin-top: 0.6rem">
        <div>
          <span class="label">Student</span>
          <div>{{ r.student.fullName }}</div>
          @if (r.student.email) {
            <a [href]="'mailto:' + r.student.email">{{ r.student.email }}</a>
          }
        </div>
        <div>
          <span class="label">Alumnus</span>
          <div>{{ r.alumni.fullName }}</div>
          <div class="muted">{{ r.alumni.jobTitle }}{{ r.alumni.company ? ' at ' + r.alumni.company : '' }}</div>
          @if (r.alumni.email) {
            <a [href]="'mailto:' + r.alumni.email">{{ r.alumni.email }}</a>
          }
        </div>
        @if (r.jobUrl) {
          <div>
            <span class="label">Job posting</span>
            <div><a [href]="r.jobUrl" target="_blank" rel="noopener">Open link &nearr;</a></div>
          </div>
        }
      </div>

      <p class="pre-wrap small" style="background: var(--bg); padding: 0.6rem 0.75rem; border-radius: 8px">{{ r.message }}</p>
      @if (r.responseNote) {
        <p class="small"><span class="label">Response note:</span> {{ r.responseNote }}</p>
      }

      @if (error()) {
        <p class="alert alert-error">{{ error() }}</p>
      }

      @if (pending(); as action) {
        <div class="stack" style="border-top: 1px solid var(--border); padding-top: 0.75rem">
          <label class="label" [for]="'note-' + r.id">Note for "{{ label(action) }}" (optional)</label>
          <textarea [id]="'note-' + r.id" rows="2" maxlength="1000" [(ngModel)]="note"></textarea>
          <div class="form-actions">
            <button type="button" class="btn btn-small" [disabled]="busy()" (click)="confirm(action)">
              Confirm {{ label(action) }}
            </button>
            <button type="button" class="btn btn-small btn-ghost" (click)="pending.set(null)">Cancel</button>
          </div>
        </div>
      } @else if (r.allowedActions.length) {
        <div class="form-actions">
          @for (a of r.allowedActions; track a) {
            <button
              type="button"
              class="btn btn-small"
              [class.btn-danger]="a === 'DECLINE' || a === 'WITHDRAW'"
              [class.btn-success]="a === 'ACCEPT' || a === 'REFER'"
              (click)="open(a)"
            >
              {{ label(a) }}
            </button>
          }
        </div>
      }
    </article>
  `,
})
export class ReferralCard {
  private readonly api = inject(ReferralApi);

  readonly referral = input.required<ReferralResponse>();
  /** Tells the parent list that this referral changed (new status). */
  readonly changed = output<ReferralResponse>();

  protected readonly pending = signal<ReferralAction | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected note = '';

  protected label(a: ReferralAction): string {
    return ACTION_LABELS[a];
  }

  protected open(a: ReferralAction): void {
    this.note = '';
    this.error.set(null);
    this.pending.set(a);
  }

  protected confirm(a: ReferralAction): void {
    this.busy.set(true);
    this.api.act(this.referral().id, a, this.note).subscribe({
      next: (updated) => {
        this.busy.set(false);
        this.pending.set(null);
        this.changed.emit(updated);
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.error.set(errorMessage(err));
      },
    });
  }
}
