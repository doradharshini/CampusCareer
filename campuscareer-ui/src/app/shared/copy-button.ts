import { Component, input, signal } from '@angular/core';

/** A "Copy" button that puts `text` on the clipboard and says "Copied!" for 2 seconds. */
@Component({
  selector: 'app-copy-button',
  template: `<button type="button" class="btn btn-small" (click)="copy()">{{ copied() ? 'Copied!' : 'Copy' }}</button>`,
})
export class CopyButton {
  readonly text = input.required<string>();
  protected readonly copied = signal(false);

  protected async copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.text());
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2000);
    } catch {
      window.alert('Could not copy. Select the link and copy it by hand.');
    }
  }
}
