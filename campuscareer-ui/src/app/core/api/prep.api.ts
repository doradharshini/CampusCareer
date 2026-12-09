import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API } from '../config';
import { PageResponse } from '../models';
import {
  AttemptResult,
  AttemptSummary,
  AttemptView,
  CreateQuizRequest,
  InterviewItem,
  InterviewRequest,
  InterviewStatus,
  ProgressResponse,
  QuestionRequest,
  QuestionResponse,
  QuizDetail,
  QuizSummary,
} from '../learning.models';
import { toParams } from './http-params';

/** Prep API: question bank, quizzes, attempts, progress, interview practice (classroom-prep-service). */
@Injectable({ providedIn: 'root' })
export class PrepApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${API}/prep`;

  questions(subject = '', page = 0, size = 100): Observable<PageResponse<QuestionResponse>> {
    return this.http.get<PageResponse<QuestionResponse>>(`${this.base}/questions`, { params: toParams({ subject, page, size }) });
  }
  subjects(): Observable<string[]> {
    return this.http.get<string[]>(`${this.base}/questions/subjects`);
  }
  createQuestion(body: QuestionRequest): Observable<QuestionResponse> {
    return this.http.post<QuestionResponse>(`${this.base}/questions`, body);
  }
  deleteQuestion(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/questions/${id}`);
  }

  quizzes(): Observable<QuizSummary[]> {
    return this.http.get<QuizSummary[]>(`${this.base}/quizzes`);
  }
  quiz(id: number): Observable<QuizDetail> {
    return this.http.get<QuizDetail>(`${this.base}/quizzes/${id}`);
  }
  createQuiz(body: CreateQuizRequest): Observable<QuizSummary> {
    return this.http.post<QuizSummary>(`${this.base}/quizzes`, body);
  }
  setPublished(id: number, published: boolean): Observable<QuizSummary> {
    return this.http.post<QuizSummary>(`${this.base}/quizzes/${id}/${published ? 'publish' : 'unpublish'}`, null);
  }
  deleteQuiz(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/quizzes/${id}`);
  }
  quizResults(id: number): Observable<AttemptSummary[]> {
    return this.http.get<AttemptSummary[]>(`${this.base}/quizzes/${id}/results`);
  }

  start(quizId: number): Observable<AttemptView> {
    return this.http.post<AttemptView>(`${this.base}/quizzes/${quizId}/attempts`, null);
  }
  submit(attemptId: number, answers: { questionId: number; chosenIndex: number | null }[]): Observable<AttemptResult> {
    return this.http.post<AttemptResult>(`${this.base}/attempts/${attemptId}/submit`, { answers });
  }
  result(attemptId: number): Observable<AttemptResult> {
    return this.http.get<AttemptResult>(`${this.base}/attempts/${attemptId}`);
  }
  myAttempts(): Observable<AttemptSummary[]> {
    return this.http.get<AttemptSummary[]>(`${this.base}/attempts/mine`);
  }

  progress(): Observable<ProgressResponse> {
    return this.http.get<ProgressResponse>(`${this.base}/progress`);
  }

  interviewCategories(): Observable<string[]> {
    return this.http.get<string[]>(`${this.base}/interview/categories`);
  }
  interview(category = ''): Observable<InterviewItem[]> {
    return this.http.get<InterviewItem[]>(`${this.base}/interview`, { params: toParams({ category }) });
  }
  createInterview(body: InterviewRequest): Observable<InterviewItem> {
    return this.http.post<InterviewItem>(`${this.base}/interview`, body);
  }
  deleteInterview(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/interview/${id}`);
  }
  setInterviewStatus(id: number, status: InterviewStatus): Observable<InterviewItem> {
    return this.http.put<InterviewItem>(`${this.base}/interview/${id}/status`, { status });
  }
}
