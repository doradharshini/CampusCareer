import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Shown for any URL that matches no route (the `**` route). */
@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink],
  template: `
    <div class="auth-page">
      <div class="card auth-card" style="text-align: center">
        <div class="stat" style="font-size: 3rem">404</div>
        <h1>Page not found</h1>
        <p class="muted">The page you are looking for does not exist.</p>
        <a class="btn" routerLink="/dashboard">Go to dashboard</a>
      </div>
    </div>
  `,
})
export class NotFoundPage {}
