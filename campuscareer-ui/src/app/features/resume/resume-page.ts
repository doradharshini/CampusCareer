import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { ResumeApi } from '../../core/api/resume.api';
import { MAX_RESUME_BYTES } from '../../core/config';
import { errorMessage } from '../../core/errors/error-message';
import { ResumeResponse } from '../../core/models';
import { fileSize } from '../../shared/text';
import { ParsedResumeView } from './parsed-resume-view';

/** /resume : upload a PDF/TXT, the backend asks the AI service to parse it, show the result. */
@Component({
  selector: 'app-resume-page',
  imports: [DatePipe, ParsedResumeView],
  templateUrl: './resume-page.html',
})
export class ResumePage {
  private readonly api = inject(ResumeApi);
  protected readonly fileSize = fileSize;

  protected readonly resumes = signal<ResumeResponse[]>([]);
  protected readonly selectedId = signal<number | null>(null);
  protected readonly selected = computed(
    () => this.resumes().find((r) => r.id === this.selectedId()) ?? null,
  );

  protected readonly uploading = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly info = signal<string | null>(null);

  constructor() {
    this.load();
  }

  protected load(): void {
    this.api.listMine().subscribe({
      next: (list) => {
        this.resumes.set(list);
        if (!this.selected() && list.length) this.selectedId.set(list[0].id);
      },
      error: (err: unknown) => this.error.set(errorMessage(err)),
    });
  }

  /** Runs when the user picks a file. We check type and size BEFORE uploading. */
  protected onFile(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    inputEl.value = ''; // allow choosing the same file again later
    if (!file) return;

    this.error.set(null);
    this.info.set(null);
    const name = file.name.toLowerCase();
    if (!name.endsWith('.pdf') && !name.endsWith('.txt')) {
      this.error.set('Only .pdf or .txt files are allowed.');
      return;
    }
    if (file.size > MAX_RESUME_BYTES) {
      this.error.set(`The file is ${fileSize(file.size)}. The limit is 2 MB.`);
      return;
    }

    this.uploading.set(true);
    this.api.upload(file).subscribe({
      next: (r) => {
        this.uploading.set(false);
        this.resumes.set([r, ...this.resumes().filter((x) => x.id !== r.id)]);
        this.selectedId.set(r.id);
        this.info.set(r.status === 'PARSED' ? 'Resume parsed.' : null);
        if (r.status === 'FAILED') this.error.set(r.errorMessage ?? 'Parsing failed.');
      },
      error: (err: unknown) => {
        this.uploading.set(false);
        this.error.set(errorMessage(err));
      },
    });
  }

  protected applyToProfile(r: ResumeResponse): void {
    this.busy.set(true);
    this.error.set(null);
    this.api.applyToProfile(r.id).subscribe({
      next: () => {
        this.busy.set(false);
        this.info.set('Skills (and empty name/headline) were added to your profile.');
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.error.set(errorMessage(err));
      },
    });
  }

  protected remove(r: ResumeResponse): void {
    if (!window.confirm(`Delete ${r.originalFilename}?`)) return;
    this.api.delete(r.id).subscribe({
      next: () => {
        this.resumes.set(this.resumes().filter((x) => x.id !== r.id));
        if (this.selectedId() === r.id) this.selectedId.set(this.resumes()[0]?.id ?? null);
      },
      error: (err: unknown) => this.error.set(errorMessage(err)),
    });
  }
}
