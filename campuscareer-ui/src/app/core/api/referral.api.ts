import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API } from '../config';
import {
  CreateReferralRequest,
  DraftReferralRequest,
  DraftReferralResponse,
  ReferralAction,
  ReferralBox,
  ReferralResponse,
  ReferralStatus,
} from '../models';
import { toParams } from './http-params';

@Injectable({ providedIn: 'root' })
export class ReferralApi {
  private readonly http = inject(HttpClient);

  create(body: CreateReferralRequest): Observable<ReferralResponse> {
    return this.http.post<ReferralResponse>(`${API}/referrals`, body);
  }

  draft(body: DraftReferralRequest): Observable<DraftReferralResponse> {
    return this.http.post<DraftReferralResponse>(`${API}/referrals/draft`, body);
  }

  list(box: ReferralBox, status?: ReferralStatus | ''): Observable<ReferralResponse[]> {
    return this.http.get<ReferralResponse[]>(`${API}/referrals`, { params: toParams({ box, status }) });
  }

  get(id: number): Observable<ReferralResponse> {
    return this.http.get<ReferralResponse>(`${API}/referrals/${id}`);
  }

  /** ACCEPT -> POST /api/referrals/{id}/accept, and so on. */
  act(id: number, action: ReferralAction, note?: string): Observable<ReferralResponse> {
    const body = note?.trim() ? { note: note.trim() } : {};
    return this.http.post<ReferralResponse>(`${API}/referrals/${id}/${action.toLowerCase()}`, body);
  }
}
