import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { KnowledgeApi } from '../../core/api/knowledge.api';
import { errorMessage } from '../../core/errors/error-message';
import { QaResponse } from '../../core/models';
import { FieldError } from '../../shared/field-error';
import { ModeBadge } from '../../shared/mode-badge';
import { AnswerPart, splitCitations } from './citations';

/** One question and (once it arrives) its answer. */
interface ChatTurn {
  id: number;
  question: string;
  response: QaResponse | null;
  parts: AnswerPart[];
  error: string | null;
}

/**
 * /ask : Career Q&A with citations (RAG on the backend).
 * The history lives only in a signal array: refreshing the page clears it.
 */
@Component({
  selector: 'app-ask-page',
  imports: [ReactiveFormsModule, FieldError, ModeBadge],
  templateUrl: './ask-page.html',
  styleUrl: './ask-page.css',
})
export class AskPage {
  private readonly api = inject(KnowledgeApi);
  private nextId = 1;

  protected readonly examples = [
    'What is the placement eligibility criteria?',
    'How do I prepare for internships?',
    'How does the alumni referral process work?',
  ];

  protected readonly turns = signal<ChatTurn[]>([]);
  protected readonly asking = signal(false);
  /** "turnId-sourceIndex" of the source card to highlight. */
  protected readonly highlighted = signal<string | null>(null);

  protected readonly form = inject(NonNullableFormBuilder).group({
    question: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(500)]],
  });

  protected askExample(q: string): void {
    this.form.setValue({ question: q });
    this.ask();
  }

  protected ask(): void {
    if (this.form.invalid || this.asking()) {
      this.form.markAllAsTouched();
      return;
    }
    const question = this.form.controls.question.value.trim();
    const turn: ChatTurn = { id: this.nextId++, question, response: null, parts: [], error: null };
    this.turns.update((list) => [...list, turn]);
    this.form.reset();
    this.asking.set(true);

    this.api.ask(question).subscribe({
      next: (res) => this.finish(turn.id, { response: res, parts: splitCitations(res.answer) }),
      error: (err: unknown) => this.finish(turn.id, { error: errorMessage(err) }),
    });
  }

  /** Clicking [n] highlights source card n of that answer and scrolls it into view. */
  protected cite(turnId: number, index: number): void {
    const key = `${turnId}-${index}`;
    this.highlighted.set(key);
    document.getElementById(`src-${key}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  protected clear(): void {
    this.turns.set([]);
  }

  private finish(id: number, patch: Partial<ChatTurn>): void {
    this.asking.set(false);
    this.turns.update((list) => list.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  }
}
