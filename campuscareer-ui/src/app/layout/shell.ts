import { Component, computed, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';
import { UnreadCountService } from '../core/notifications/unread-count.service';
import { ThemeService } from '../core/theme.service';
import { Icon } from '../shared/icon';
import { NAV_ITEMS } from './nav-items';

/**
 * The frame around every logged-in page: a floating frosted top bar (brand, theme switch, bell,
 * user chip, logout), a macOS-style segmented control of tabs filtered by role, and a
 * <router-outlet> for the page itself.
 */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon],
  templateUrl: './shell.html',
  styleUrl: './shell.css',
})
export class Shell {
  private readonly auth = inject(AuthService);
  protected readonly unread = inject(UnreadCountService);
  protected readonly theme = inject(ThemeService);

  protected readonly user = this.auth.user;

  /** computed() re-runs only when user() changes. */
  protected readonly navItems = computed(() => {
    const role = this.user()?.role;
    return role ? NAV_ITEMS.filter((item) => item.roles.includes(role)) : [];
  });

  protected readonly initial = computed(() => (this.user()?.email ?? '?').charAt(0).toUpperCase());

  constructor() {
    // Poll the unread count every 30 s while the shell is on screen.
    this.unread.poll().pipe(takeUntilDestroyed()).subscribe();
  }

  protected logout(): void {
    this.auth.logout();
  }
}
