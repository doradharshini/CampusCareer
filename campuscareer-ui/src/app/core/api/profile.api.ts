import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API } from '../config';
import { DirectoryEntry, DirectoryQuery, PageResponse, ProfileResponse, UpdateProfileRequest } from '../models';
import { toParams } from './http-params';

/** Profiles + alumni directory. Methods return Observables: nothing is sent until someone subscribes. */
@Injectable({ providedIn: 'root' })
export class ProfileApi {
  private readonly http = inject(HttpClient);

  getMine(): Observable<ProfileResponse> {
    return this.http.get<ProfileResponse>(`${API}/profiles/me`);
  }

  saveMine(body: UpdateProfileRequest): Observable<ProfileResponse> {
    return this.http.put<ProfileResponse>(`${API}/profiles/me`, body);
  }

  get(userId: number): Observable<ProfileResponse> {
    return this.http.get<ProfileResponse>(`${API}/profiles/${userId}`);
  }

  directory(query: DirectoryQuery): Observable<PageResponse<DirectoryEntry>> {
    return this.http.get<PageResponse<DirectoryEntry>>(`${API}/directory`, {
      params: toParams({ ...query }),
    });
  }
}
