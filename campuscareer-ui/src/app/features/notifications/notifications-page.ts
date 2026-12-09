import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { NotificationApi } from '../../core/api/notification.api';
import { errorMessage } from '../../core/errors/error-message';
import { AppNotification } from '../../core/models';
import { UnreadCountService } from '../../core/notifications/unread-count.service';

/** /notifications : list, mark read, mark all read, click to open the linked page. */
@Component({
  selector: 'app-notifications-page',
  imports: [DatePipe],
  template: `
    <div class="page-header">
      <div>
        <h1>Notifications</h1>
        <p class="muted">{{ unreadCount() }} unread</p>
      </div>
      <button type="button" class="btn btn-ghost" [disabled]="unreadCount() === 0" (click)="markAll()">Mark all read</button>
    </div>

    @if (error()) {
      <p class="alert alert-error">{{ error() }}</p>
    }

    <div class="card" style="padding: 0">
      @for (n of items(); track n.id) {
        <div class="notif" [class.unread]="!n.read" (click)="open(n)" (keydown.enter)="open(n)" tabindex="0">
          <span class="dot" [style.visibility]="n.read ? 'hidden' : 'visible'"></span>
          <div class="spacer">
            <div>{{ n.message }}</div>
            <div class="muted small">{{ n.type }} &middot; {{ n.createdAt | date: 'medium' }}</div>
          </div>
          @if (!n.read) {
            <button type="button" class="btn btn-small btn-ghost" (click)="$event.stopPropagation(); markRead(n)">Mark read</button>
          }
        </div>
      } @empty {
        <p class="empty">{{ loading() ? 'Loading...' : 'No notifications yet.' }}</p>
      }
    </div>
  `,
  styles: `
    .notif {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.8rem 1rem;
      border-bottom: 1px solid var(--border);
      cursor: pointer;
    }
    .notif:last-child { border-bottom: 0; }
    .notif:hover { background: var(--bg); }
    .notif.unread { background: var(--primary-soft); }
    .dot { width: 0.55rem; height: 0.55rem; border-radius: 50%; background: var(--primary); flex-shrink: 0; }
  `,
})
export class NotificationsPage {
  private readonly api = inject(NotificationApi);
  private readonly router = inject(Router);
  private readonly unread = inject(UnreadCountService);

  protected readonly items = signal<AppNotification[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly unreadCount = computed(() => this.items().filter((n) => !n.read).length);

  constructor() {
    this.api.list(false).subscribe({
      next: (list) => {
        this.items.set(list);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(errorMessage(err));
        this.loading.set(false);
      },
    });
  }

  protected markRead(n: AppNotification): void {
    this.api.markRead(n.id).subscribe({
      next: () => {
        this.setRead((x) => x.id === n.id);
        this.unread.refresh(); // update the bell right away
      },
      error: (err: unknown) => this.error.set(errorMessage(err)),
    });
  }

  protected markAll(): void {
    this.api.markAllRead().subscribe({
      next: () => {
        this.setRead(() => true);
        this.unread.refresh();
      },
      error: (err: unknown) => this.error.set(errorMessage(err)),
    });
  }

  /** Mark as read (if needed) and go to the notification's link, e.g. /referrals. */
  protected open(n: AppNotification): void {
    if (!n.read) this.markRead(n);
    if (n.link) this.router.navigateByUrl(n.link);
  }

  private setRead(match: (n: AppNotification) => boolean): void {
    this.items.update((list) => list.map((n) => (match(n) ? { ...n, read: true } : n)));
  }
}
