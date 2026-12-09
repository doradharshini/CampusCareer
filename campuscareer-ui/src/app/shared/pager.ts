import { Component, input, output } from '@angular/core';

/**
 * Previous / next buttons for a PageResponse.
 * `input()` = data coming IN from the parent; `output()` = events going OUT to the parent.
 * Usage: <app-pager [page]="p.page" [totalPages]="p.totalPages" [totalItems]="p.totalItems" (pageChange)="load($event)" />
 */
@Component({
  selector: 'app-pager',
  template: `
    @if (totalPages() > 1 || totalItems() > 0) {
      <div class="pager">
        <button type="button" class="btn btn-ghost" [disabled]="page() <= 0" (click)="pageChange.emit(page() - 1)">
          &larr; Previous
        </button>
        <span class="muted">Page {{ page() + 1 }} of {{ totalPages() || 1 }} &middot; {{ totalItems() }} total</span>
        <button
          type="button"
          class="btn btn-ghost"
          [disabled]="page() + 1 >= totalPages()"
          (click)="pageChange.emit(page() + 1)"
        >
          Next &rarr;
        </button>
      </div>
    }
  `,
})
export class Pager {
  readonly page = input.required<number>();
  readonly totalPages = input.required<number>();
  readonly totalItems = input(0);
  readonly pageChange = output<number>();
}
