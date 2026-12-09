import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API } from '../config';
import {
  AnnouncementResponse,
  AssignmentResponse,
  ClassResponse,
  CreateAssignmentRequest,
  CreateClassRequest,
  LessonResponse,
  StudentResponse,
  SubmissionResponse,
} from '../learning.models';
import { downloadFile } from './download';

/** Classroom API. /api/classroom is proxied to classroom-prep-service on :8082 (proxy.conf.json). */
@Injectable({ providedIn: 'root' })
export class ClassroomApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${API}/classroom`;

  listClasses(): Observable<ClassResponse[]> {
    return this.http.get<ClassResponse[]>(`${this.base}/classes`);
  }
  createClass(body: CreateClassRequest): Observable<ClassResponse> {
    return this.http.post<ClassResponse>(`${this.base}/classes`, body);
  }
  getClass(id: number): Observable<ClassResponse> {
    return this.http.get<ClassResponse>(`${this.base}/classes/${id}`);
  }
  resetJoinCode(id: number): Observable<ClassResponse> {
    return this.http.post<ClassResponse>(`${this.base}/classes/${id}/join-code/reset`, null);
  }
  join(code: string): Observable<ClassResponse> {
    return this.http.post<ClassResponse>(`${this.base}/join`, { code });
  }
  students(classId: number): Observable<StudentResponse[]> {
    return this.http.get<StudentResponse[]>(`${this.base}/classes/${classId}/students`);
  }
  removeStudent(classId: number, studentId: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/classes/${classId}/students/${studentId}`);
  }

  lessons(classId: number): Observable<LessonResponse[]> {
    return this.http.get<LessonResponse[]>(`${this.base}/classes/${classId}/lessons`);
  }
  /** multipart/form-data: text fields plus an optional file part named "file". */
  createLesson(classId: number, v: { title: string; body: string; linkUrl: string; file: File | null }): Observable<LessonResponse> {
    const form = new FormData();
    form.append('title', v.title);
    if (v.body) form.append('body', v.body);
    if (v.linkUrl) form.append('linkUrl', v.linkUrl);
    if (v.file) form.append('file', v.file);
    return this.http.post<LessonResponse>(`${this.base}/classes/${classId}/lessons`, form);
  }
  deleteLesson(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/lessons/${id}`);
  }
  downloadLesson(l: LessonResponse): Observable<void> {
    return downloadFile(this.http, `${this.base}/lessons/${l.id}/file`, l.fileName ?? 'lesson');
  }

  announcements(classId: number): Observable<AnnouncementResponse[]> {
    return this.http.get<AnnouncementResponse[]>(`${this.base}/classes/${classId}/announcements`);
  }
  announce(classId: number, message: string): Observable<AnnouncementResponse> {
    return this.http.post<AnnouncementResponse>(`${this.base}/classes/${classId}/announcements`, { message });
  }
  deleteAnnouncement(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/announcements/${id}`);
  }

  assignments(classId: number): Observable<AssignmentResponse[]> {
    return this.http.get<AssignmentResponse[]>(`${this.base}/classes/${classId}/assignments`);
  }
  createAssignment(classId: number, body: CreateAssignmentRequest): Observable<AssignmentResponse> {
    return this.http.post<AssignmentResponse>(`${this.base}/classes/${classId}/assignments`, body);
  }
  assignment(id: number): Observable<AssignmentResponse> {
    return this.http.get<AssignmentResponse>(`${this.base}/assignments/${id}`);
  }
  deleteAssignment(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/assignments/${id}`);
  }
  submit(assignmentId: number, text: string, file: File | null): Observable<SubmissionResponse> {
    const form = new FormData();
    if (text) form.append('text', text);
    if (file) form.append('file', file);
    return this.http.put<SubmissionResponse>(`${this.base}/assignments/${assignmentId}/submission`, form);
  }
  submissions(assignmentId: number): Observable<SubmissionResponse[]> {
    return this.http.get<SubmissionResponse[]>(`${this.base}/assignments/${assignmentId}/submissions`);
  }
  grade(submissionId: number, points: number, feedback: string): Observable<SubmissionResponse> {
    return this.http.post<SubmissionResponse>(`${this.base}/submissions/${submissionId}/grade`, { points, feedback });
  }
  downloadSubmission(s: { id: number; fileName: string | null }): Observable<void> {
    return downloadFile(this.http, `${this.base}/submissions/${s.id}/file`, s.fileName ?? 'submission');
  }
}
