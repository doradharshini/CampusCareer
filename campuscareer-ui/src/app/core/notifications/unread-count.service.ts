import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, switchMap, timer } from 'rxjs';
import { NotificationApi } from '../api/notification.api';
import { NOTIFICATION_POLL_MS } from '../config';

/**
 * Keeps the bell's unread count in a signal.
 * `poll()` returns an Observable that asks the server now and then every 30 s;
 * the shell subscribes to it and the subscription stops when the shell is destroyed (logout).
 */
@Injectable({ providedIn: 'root' })
export class UnreadCountService {
  private readonly api = inject(NotificationApi);
  readonly count = signal(0);

  poll(): Observable<number> {
    return timer(0, NOTIFICATION_POLL_MS).pipe(switchMap(() => this.fetch()));
  }

  /** Ask once (e.g. right after marking notifications read). */
  refresh(): void {
    this.fetch().subscribe();
  }

  private fetch(): Observable<number> {
    return this.api.unreadCount().pipe(
      map((res) => {
        this.count.set(res.count);
        return res.count;
      }),
      catchError(() => of(this.count())), // a failed poll must not kill the timer
    );
  }
}
