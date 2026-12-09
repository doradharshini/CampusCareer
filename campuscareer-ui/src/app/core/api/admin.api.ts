import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API } from '../config';
import {
  AdminStats,
  AiCallEntry,
  AiHealth,
  AuditEntry,
  ImportResult,
  InviteRequest,
  InviteResponse,
  PageResponse,
  Role,
  UserResponse,
  UserStatus,
} from '../models';
import { toParams } from './http-params';

/** Everything under ADMIN: users, CSV import, stats, audit log, AI call log, AI health. */
@Injectable({ providedIn: 'root' })
export class AdminApi {
  private readonly http = inject(HttpClient);

  // ----- users -----
  listUsers(role: Role | '', page: number, size = 20): Observable<PageResponse<UserResponse>> {
    return this.http.get<PageResponse<UserResponse>>(`${API}/users`, {
      params: toParams({ role, page, size }),
    });
  }

  invite(body: InviteRequest): Observable<InviteResponse> {
    return this.http.post<InviteResponse>(`${API}/users`, body);
  }

  reinvite(id: number): Observable<InviteResponse> {
    return this.http.post<InviteResponse>(`${API}/users/${id}/reinvite`, null);
  }

  setStatus(id: number, status: Extract<UserStatus, 'ACTIVE' | 'DISABLED'>): Observable<UserResponse> {
    return this.http.post<UserResponse>(`${API}/users/${id}/status`, { status });
  }

  // ----- CSV import -----
  importUsers(file: File): Observable<ImportResult> {
    const form = new FormData();
    form.append('file', file);
    return this.http.post<ImportResult>(`${API}/admin/import/users`, form);
  }

  // ----- monitoring -----
  stats(): Observable<AdminStats> {
    return this.http.get<AdminStats>(`${API}/admin/stats`);
  }

  aiHealth(): Observable<AiHealth> {
    return this.http.get<AiHealth>(`${API}/admin/ai-health`);
  }

  audit(page: number, size = 20): Observable<PageResponse<AuditEntry>> {
    return this.http.get<PageResponse<AuditEntry>>(`${API}/admin/audit`, { params: { page, size } });
  }

  aiCalls(page: number, size = 20): Observable<PageResponse<AiCallEntry>> {
    return this.http.get<PageResponse<AiCallEntry>>(`${API}/admin/ai-calls`, { params: { page, size } });
  }
}
