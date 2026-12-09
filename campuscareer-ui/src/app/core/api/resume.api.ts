import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API } from '../config';
import { MentorMatch, ProfileResponse, ResumeResponse } from '../models';

/** Resumes (STUDENT, ALUMNI) and mentor matching (STUDENT). */
@Injectable({ providedIn: 'root' })
export class ResumeApi {
  private readonly http = inject(HttpClient);

  /** multipart/form-data with one part named `file`. The browser sets the Content-Type boundary. */
  upload(file: File): Observable<ResumeResponse> {
    const form = new FormData();
    form.append('file', file);
    return this.http.post<ResumeResponse>(`${API}/resumes`, form);
  }

  listMine(): Observable<ResumeResponse[]> {
    return this.http.get<ResumeResponse[]>(`${API}/resumes/me`);
  }

  get(id: number): Observable<ResumeResponse> {
    return this.http.get<ResumeResponse>(`${API}/resumes/${id}`);
  }

  applyToProfile(id: number): Observable<ProfileResponse> {
    return this.http.post<ProfileResponse>(`${API}/resumes/${id}/apply-to-profile`, null);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${API}/resumes/${id}`);
  }

  mentorMatches(limit = 10): Observable<MentorMatch[]> {
    return this.http.get<MentorMatch[]>(`${API}/mentors/matches`, { params: { limit } });
  }
}
