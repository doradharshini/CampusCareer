import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API } from '../config';
import { CreateKnowledgeDocumentRequest, KnowledgeDocument, QaResponse, ReindexResponse } from '../models';

/** Career Q&A (any role) and the knowledge base behind it (ADMIN). */
@Injectable({ providedIn: 'root' })
export class KnowledgeApi {
  private readonly http = inject(HttpClient);

  ask(question: string): Observable<QaResponse> {
    return this.http.post<QaResponse>(`${API}/qa/ask`, { question });
  }

  listDocuments(): Observable<KnowledgeDocument[]> {
    return this.http.get<KnowledgeDocument[]>(`${API}/knowledge/documents`);
  }

  addDocument(body: CreateKnowledgeDocumentRequest): Observable<KnowledgeDocument> {
    return this.http.post<KnowledgeDocument>(`${API}/knowledge/documents`, body);
  }

  deleteDocument(id: number): Observable<void> {
    return this.http.delete<void>(`${API}/knowledge/documents/${id}`);
  }

  reindex(): Observable<ReindexResponse> {
    return this.http.post<ReindexResponse>(`${API}/knowledge/reindex`, null);
  }
}
