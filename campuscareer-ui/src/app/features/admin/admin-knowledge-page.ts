import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { KnowledgeApi } from '../../core/api/knowledge.api';
import { errorMessage, fieldErrors } from '../../core/errors/error-message';
import { KnowledgeDocument } from '../../core/models';
import { FieldError } from '../../shared/field-error';

/** /admin/knowledge : the documents Career Q&A searches (RAG). Add, delete, reindex. */
@Component({
  selector: 'app-admin-knowledge-page',
  imports: [DatePipe, ReactiveFormsModule, FieldError],
  template: `
    <div class="page-header">
      <div>
        <h1>Knowledge base</h1>
        <p class="muted">College documents that Career Q&amp;A answers from. Each is split into chunks and embedded.</p>
      </div>
      <button type="button" class="btn btn-ghost" [disabled]="reindexing()" (click)="reindex()">
        @if (reindexing()) {
          <span class="spinner"></span>
        }
        Reindex all
      </button>
    </div>

    @if (error()) {
      <p class="alert alert-error">{{ error() }}</p>
    }
    @if (info()) {
      <p class="alert alert-success">{{ info() }}</p>
    }

    <section class="card">
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Title</th><th>Source</th><th>Chunks</th><th>Indexed</th><th>Created</th><th></th></tr>
          </thead>
          <tbody>
            @for (d of docs(); track d.id) {
              <tr>
                <td>{{ d.title }}</td>
                <td class="muted">{{ d.source || '-' }}</td>
                <td>{{ d.chunkCount }}</td>
                <td><span class="badge status-{{ d.indexed }}">{{ d.indexed ? 'yes' : 'no' }}</span></td>
                <td>{{ d.createdAt | date: 'mediumDate' }}</td>
                <td><button type="button" class="btn btn-small btn-danger" (click)="remove(d)">Delete</button></td>
              </tr>
            } @empty {
              <tr><td colspan="6" class="empty">No documents yet.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </section>

    <section class="card" style="margin-top: 1rem">
      <h2>Add a document</h2>
      <form class="form" [formGroup]="form" (ngSubmit)="add()">
        <div class="form-row">
          <div class="field">
            <label for="title">Title *</label>
            <input id="title" type="text" formControlName="title" />
            <app-field-error [control]="form.controls.title" label="Title" [server]="serverErrors()['title']" />
          </div>
          <div class="field">
            <label for="source">Source</label>
            <input id="source" type="text" formControlName="source" placeholder="e.g. Placement handbook 2026" />
          </div>
        </div>
        <div class="field">
          <label for="content">Content * (50 to 200000 characters)</label>
          <textarea id="content" rows="10" formControlName="content"></textarea>
          <small class="muted">{{ form.controls.content.value.length }} characters</small>
          <app-field-error [control]="form.controls.content" label="Content" [server]="serverErrors()['content']" />
        </div>
        <div class="form-actions">
          <button type="submit" class="btn" [disabled]="saving()">Add document</button>
        </div>
      </form>
    </section>
  `,
})
export class AdminKnowledgePage {
  private readonly api = inject(KnowledgeApi);
  protected readonly docs = signal<KnowledgeDocument[]>([]);
  protected readonly error = signal<string | null>(null);
  protected readonly info = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly reindexing = signal(false);
  protected readonly serverErrors = signal<Record<string, string>>({});

  protected readonly form = inject(NonNullableFormBuilder).group({
    title: ['', [Validators.required, Validators.maxLength(200)]],
    source: [''],
    content: ['', [Validators.required, Validators.minLength(50), Validators.maxLength(200000)]],
  });

  constructor() {
    this.load();
  }

  private load(): void {
    this.api.listDocuments().subscribe({
      next: (d) => this.docs.set(d),
      error: (err: unknown) => this.error.set(errorMessage(err)),
    });
  }

  protected add(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.saving.set(true);
    this.error.set(null);
    this.info.set(null);
    this.serverErrors.set({});
    this.api.addDocument({ title: v.title.trim(), source: v.source.trim() || null, content: v.content }).subscribe({
      next: (doc) => {
        this.saving.set(false);
        this.docs.update((list) => [doc, ...list]);
        this.form.reset();
        this.info.set(`Added "${doc.title}" (${doc.chunkCount} chunks).`);
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.error.set(errorMessage(err));
        this.serverErrors.set(fieldErrors(err));
      },
    });
  }

  protected remove(d: KnowledgeDocument): void {
    if (!window.confirm(`Delete "${d.title}"?`)) return;
    this.api.deleteDocument(d.id).subscribe({
      next: () => this.docs.update((list) => list.filter((x) => x.id !== d.id)),
      error: (err: unknown) => this.error.set(errorMessage(err)),
    });
  }

  protected reindex(): void {
    this.reindexing.set(true);
    this.error.set(null);
    this.info.set(null);
    this.api.reindex().subscribe({
      next: (r) => {
        this.reindexing.set(false);
        this.info.set(`Reindexed ${r.documents} documents into ${r.chunks} chunks.`);
        this.load();
      },
      error: (err: unknown) => {
        this.reindexing.set(false);
        this.error.set(errorMessage(err));
      },
    });
  }
}
