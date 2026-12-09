// Typed models that mirror docs/api-contract.md exactly.
// A TypeScript "type" is only a compile-time shape check: it does not exist at runtime,
// but it stops us from typing `user.emial` by mistake.

export type Role = 'STUDENT' | 'ALUMNI' | 'ADMIN' | 'TEACHER';
export type UserStatus = 'INVITED' | 'ACTIVE' | 'DISABLED';

/** Generic paged list returned by every `?page=&size=` endpoint. */
export interface PageResponse<T> {
  items: T[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

/** RFC 9457 problem details (the backend's error body). */
export interface ProblemDetail {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  errors?: Record<string, string>;
}

// ---------- Auth ----------
export interface LoginRequest {
  email: string;
  password: string;
}
export interface LoginResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresInSeconds: number;
}
export interface ActivateRequest {
  token: string;
  password: string;
}
export interface Me {
  id: number;
  email: string;
  role: Role;
}

// ---------- Users (ADMIN) ----------
export interface UserResponse {
  id: number;
  email: string;
  role: Role;
  status: UserStatus;
  createdAt: string;
}
export interface InviteRequest {
  email: string;
  role: Role;
}
export interface InviteResponse {
  user: UserResponse;
  activationToken: string;
  activationExpiresAt: string;
}

// ---------- CSV import (ADMIN) ----------
export interface ImportRow {
  line: number;
  email: string;
  status: 'CREATED' | 'FAILED';
  error?: string | null;
  activationToken?: string | null;
}
export interface ImportResult {
  total: number;
  created: number;
  failed: number;
  rows: ImportRow[];
}

// ---------- Profiles ----------
export interface AlumniDetails {
  company: string | null;
  jobTitle: string | null;
  location: string | null;
  yearsExperience: number | null;
  openToMentoring: boolean;
  openToReferrals: boolean;
}
export interface ProfileResponse {
  userId: number;
  email: string | null;
  role: Role;
  fullName: string;
  headline: string | null;
  bio: string | null;
  department: string | null;
  graduationYear: number | null;
  linkedinUrl: string | null;
  skills: string[];
  alumni: AlumniDetails | null;
  updatedAt: string;
}
export interface UpdateProfileRequest {
  fullName: string;
  headline?: string | null;
  bio?: string | null;
  department?: string | null;
  graduationYear?: number | null;
  linkedinUrl?: string | null;
  skills: string[];
  alumni?: AlumniDetails | null;
}

// ---------- Directory ----------
export interface DirectoryEntry {
  userId: number;
  fullName: string;
  headline: string | null;
  department: string | null;
  graduationYear: number | null;
  company: string | null;
  jobTitle: string | null;
  location: string | null;
  skills: string[];
  openToMentoring: boolean;
  openToReferrals: boolean;
}
export interface DirectoryQuery {
  q?: string;
  skill?: string;
  company?: string;
  graduationYear?: number | null;
  page?: number;
  size?: number;
}

// ---------- Resumes ----------
export type AiMode = 'claude' | 'offline';
export interface ParsedResume {
  fullName: string | null;
  email: string | null;
  phone: string | null;
  headline: string | null;
  summary: string | null;
  skills: string[];
  education: { institution: string; degree: string; year: number | string | null }[];
  experience: {
    company: string;
    title: string;
    startDate: string | null;
    endDate: string | null;
    summary: string | null;
  }[];
  totalYearsExperience: number | null;
  mode: AiMode;
}
export type ResumeStatus = 'UPLOADED' | 'PARSED' | 'FAILED';
export interface ResumeResponse {
  id: number;
  originalFilename: string;
  sizeBytes: number;
  status: ResumeStatus;
  parsed: ParsedResume | null;
  errorMessage: string | null;
  uploadedAt: string;
  parsedAt: string | null;
}

// ---------- Mentor matching ----------
export interface MentorMatch {
  alumni: DirectoryEntry;
  score: number; // 0..1
  breakdown: { skills: number; similarity: number; department: number };
  sharedSkills: string[];
  reasons: string[];
}

// ---------- Referrals ----------
export type ReferralStatus =
  | 'REQUESTED'
  | 'ACCEPTED'
  | 'REFERRED'
  | 'DECLINED'
  | 'WITHDRAWN'
  | 'EXPIRED';
export type ReferralAction = 'ACCEPT' | 'DECLINE' | 'REFER' | 'WITHDRAW';
export type ReferralBox = 'sent' | 'received';

export interface ReferralResponse {
  id: number;
  student: { userId: number; fullName: string; email: string | null };
  alumni: {
    userId: number;
    fullName: string;
    company: string | null;
    jobTitle: string | null;
    email: string | null;
  };
  company: string;
  jobTitle: string;
  jobUrl: string | null;
  message: string;
  responseNote: string | null;
  status: ReferralStatus;
  allowedActions: ReferralAction[];
  createdAt: string;
  updatedAt: string;
}
export interface CreateReferralRequest {
  alumniId: number;
  company: string;
  jobTitle: string;
  jobUrl?: string | null;
  message: string;
}
export interface DraftReferralRequest {
  alumniId: number;
  company: string;
  jobTitle: string;
  jobUrl?: string | null;
  note?: string | null;
}
export interface DraftReferralResponse {
  message: string;
  mode: AiMode;
}

// ---------- Career Q&A ----------
export interface QaSource {
  index: number;
  documentId: number;
  title: string;
  chunkId: number;
  snippet: string;
  score: number;
}
export interface QaResponse {
  answer: string;
  mode: AiMode;
  sources: QaSource[];
}

// ---------- Knowledge base (ADMIN) ----------
export interface KnowledgeDocument {
  id: number;
  title: string;
  source: string | null;
  chunkCount: number;
  indexed: boolean;
  createdAt: string;
}
export interface CreateKnowledgeDocumentRequest {
  title: string;
  source?: string | null;
  content: string;
}
export interface ReindexResponse {
  documents: number;
  chunks: number;
}

// ---------- Notifications ----------
export interface AppNotification {
  id: number;
  type: string;
  message: string;
  link: string | null;
  read: boolean;
  createdAt: string;
}

// ---------- Admin ----------
export interface AdminStats {
  usersByRole: Record<Role, number>;
  activeUsers: number;
  referralsByStatus: Partial<Record<ReferralStatus, number>>;
  resumesParsed: number;
  knowledgeDocuments: number;
  aiCalls: { total: number; failed: number; avgLatencyMs: number };
}
export interface AuditEntry {
  id: number;
  actorId: number | null;
  actorEmail: string | null;
  action: string;
  targetType: string | null;
  targetId: string | number | null;
  details: string | null;
  createdAt: string;
}
export interface AiCallEntry {
  id: number;
  userId: number | null;
  feature: string;
  mode: string;
  success: boolean;
  latencyMs: number;
  error: string | null;
  createdAt: string;
}
export interface AiHealth {
  reachable: boolean;
  mode: string;
  embeddingProvider: string;
}
