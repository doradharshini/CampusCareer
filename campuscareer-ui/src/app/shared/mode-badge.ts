import { Component, input } from '@angular/core';

/** "AI: claude" (real model answered) or "AI: offline" (fallback without the model). */
@Component({
  selector: 'app-mode-badge',
  template: `<span class="badge" [class.badge-ai]="mode() === 'claude'" [class.badge-muted]="mode() !== 'claude'"
    >AI: {{ mode() }}</span
  >`,
})
export class ModeBadge {
  readonly mode = input.required<string>();
}
