import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ReferralApi } from '../../core/api/referral.api';
import { SessionStore } from '../../core/auth/session.store';
import { errorMessage } from '../../core/errors/error-message';
import { ReferralBox, ReferralResponse, ReferralStatus } from '../../core/models';
import { ReferralCard } from './referral-card';

/** /referrals : STUDENT sees the "sent" box, ALUMNI the "received" box. */
@Component({
  selector: 'app-referrals-page',
  imports: [FormsModule, RouterLink, ReferralCard],
  template: `
    <div class="page-header">
      <div>
        <h1>Referrals</h1>
        <p class="muted">{{ box() === 'sent' ? 'Requests you sent to alumni.' : 'Requests students sent to you.' }}</p>
      </div>
      <div class="row">
        <select [ngModel]="status()" (ngModelChange)="status.set($event); load()" aria-label="Filter by status" style="width: auto">
          <option value="">All statuses</option>
          @for (s of statuses; track s) {
            <option [value]="s">{{ s }}</option>
          }
        </select>
        @if (box() === 'sent') {
          <a class="btn" routerLink="/directory">Find an alumnus</a>
        }
      </div>
    </div>

    @if (error()) {
      <p class="alert alert-error">{{ error() }}</p>
    }
    @if (loading()) {
      <p class="muted">Loading...</p>
    }

    <div class="stack">
      @for (r of referrals(); track r.id) {
        <app-referral-card [referral]="r" (changed)="replace($event)" />
      } @empty {
        @if (!loading()) {
          <p class="empty">No referral requests{{ status() ? ' with status ' + status() : '' }}.</p>
        }
      }
    </div>
  `,
})
export class ReferralsPage {
  private readonly api = inject(ReferralApi);
  private readonly session = inject(SessionStore);

  protected readonly statuses: ReferralStatus[] = ['REQUESTED', 'ACCEPTED', 'REFERRED', 'DECLINED', 'WITHDRAWN', 'EXPIRED'];
  protected readonly box = computed<ReferralBox>(() => (this.session.role() === 'ALUMNI' ? 'received' : 'sent'));
  protected readonly status = signal<ReferralStatus | ''>('');
  protected readonly referrals = signal<ReferralResponse[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.list(this.box(), this.status()).subscribe({
      next: (list) => {
        this.referrals.set(list);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(errorMessage(err));
        this.loading.set(false);
      },
    });
  }

  /** Swap in the updated referral returned by an action. */
  protected replace(updated: ReferralResponse): void {
    this.referrals.set(this.referrals().map((r) => (r.id === updated.id ? updated : r)));
  }
}
