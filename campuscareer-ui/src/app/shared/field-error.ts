import { Component, input } from '@angular/core';
import { AbstractControl } from '@angular/forms';

/**
 * Shows one validation message under a form field:
 * first the browser-side (reactive form) error once the field is touched,
 * otherwise the server's message for that field (from problem-detail `errors`).
 */
@Component({
  selector: 'app-field-error',
  template: `
    @if (message(); as msg) {
      <small class="field-error">{{ msg }}</small>
    }
  `,
})
export class FieldError {
  readonly control = input<AbstractControl | null>(null);
  readonly server = input<string | undefined>(undefined);
  readonly label = input('This field');

  message(): string | null {
    const c = this.control();
    if (c && c.invalid && (c.touched || c.dirty) && c.errors) {
      const e = c.errors;
      if (e['required']) return `${this.label()} is required.`;
      if (e['email']) return 'Enter a valid email address.';
      if (e['minlength']) return `${this.label()} must be at least ${e['minlength'].requiredLength} characters.`;
      if (e['maxlength']) return `${this.label()} must be at most ${e['maxlength'].requiredLength} characters.`;
      if (e['min']) return `${this.label()} must be at least ${e['min'].min}.`;
      if (e['max']) return `${this.label()} must be at most ${e['max'].max}.`;
      if (e['pattern']) return `${this.label()} has the wrong format.`;
      if (e['mismatch']) return 'The two passwords do not match.';
      return `${this.label()} is invalid.`;
    }
    return this.server() ?? null;
  }
}
