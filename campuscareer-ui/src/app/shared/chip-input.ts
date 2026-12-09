import { Component, input, model, signal } from '@angular/core';

/**
 * Skills as "chips": type a skill + Enter to add, click x to remove.
 * `model()` is a two-way signal: the parent writes <app-chip-input [(values)]="skills" />
 * and both sides always see the same array.
 */
@Component({
  selector: 'app-chip-input',
  template: `
    <div class="chip-input">
      @for (value of values(); track value) {
        <span class="chip">
          {{ value }}
          <button type="button" class="chip-x" [attr.aria-label]="'Remove ' + value" (click)="remove(value)">
            &times;
          </button>
        </span>
      }
      <input
        type="text"
        [placeholder]="values().length >= max() ? 'Limit reached' : placeholder()"
        [disabled]="values().length >= max()"
        [value]="draft()"
        (input)="draft.set($any($event.target).value)"
        (keydown.enter)="add($event)"
        (keydown.backspace)="removeLastIfEmpty()"
      />
    </div>
    <small class="muted">{{ values().length }}/{{ max() }} &middot; press Enter to add</small>
  `,
})
export class ChipInput {
  readonly values = model<string[]>([]);
  readonly max = input(30);
  readonly placeholder = input('Type a skill and press Enter');
  protected readonly draft = signal('');

  protected add(event: Event): void {
    event.preventDefault(); // Enter must not submit the surrounding form
    const value = this.draft().trim();
    if (!value) return;
    const exists = this.values().some((v) => v.toLowerCase() === value.toLowerCase());
    if (!exists && this.values().length < this.max()) {
      // Signals hold immutable values: create a NEW array instead of push().
      this.values.set([...this.values(), value]);
    }
    this.draft.set('');
  }

  protected remove(value: string): void {
    this.values.set(this.values().filter((v) => v !== value));
  }

  protected removeLastIfEmpty(): void {
    if (this.draft() === '' && this.values().length > 0) {
      this.values.set(this.values().slice(0, -1));
    }
  }
}
