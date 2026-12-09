# CampusCareer AI: API contract (v1)

The single source of truth for the JSON the Angular UI and the Spring Boot backend exchange.
Backend: `http://localhost:8080`. AI service (internal only, called by the backend): `http://localhost:8001`.
The UI calls only the backend, through the Angular dev proxy (`/api` -> `http://localhost:8080`).

## Conventions
- Auth: `Authorization: Bearer <accessToken>` on every call except login and activate.
- Times are ISO-8601 UTC strings (`2026-12-05T10:15:30Z`).
- Errors are RFC 9457 problem details: `{ "type", "title", "status", "detail", "errors"?: { field: message } }`.
  - 400 invalid input (see `errors` for field messages), 401 not logged in / token expired (body may be empty),
    403 wrong role, 404 not found, 409 conflict (duplicate), 503 AI service unavailable.
- Pages: `PageResponse<T> = { items: T[], page: number, size: number, totalItems: number, totalPages: number }`.
  Query `?page=0&size=20` (size max 100).
- Roles: `STUDENT`, `ALUMNI`, `ADMIN`. User status: `INVITED`, `ACTIVE`, `DISABLED`.

## Auth
| Method | Path | Who | Body | Response |
|---|---|---|---|---|
| POST | /api/auth/login | public | `{email, password}` | `{accessToken, tokenType:"Bearer", expiresInSeconds}` |
| POST | /api/auth/activate | public | `{token, password}` (password 10..72 chars) | 204 |
| GET | /api/auth/me | any | | `{id, email, role}` |

## Users (ADMIN)
`UserResponse = {id, email, role, status, createdAt}`

| Method | Path | Body | Response |
|---|---|---|---|
| POST | /api/users | `{email, role}` | 201 `{user: UserResponse, activationToken, activationExpiresAt}` |
| GET | /api/users?role=&page=&size= | | `PageResponse<UserResponse>` |
| GET | /api/users/{id} | | `UserResponse` |
| POST | /api/users/{id}/reinvite | | `{user: UserResponse, activationToken, activationExpiresAt}` (only INVITED users) |
| POST | /api/users/{id}/status | `{status: "ACTIVE"\|"DISABLED"}` | `UserResponse` (cannot disable yourself) |

Activation link shown to the admin: `http://localhost:4200/activate?token=<activationToken>` (no email server in dev).

## CSV import (ADMIN)
| Method | Path | Body | Response |
|---|---|---|---|
| POST | /api/admin/import/users | multipart `file` (CSV, max 1 MB, max 500 rows) | `ImportResult` |

CSV header (exact): `email,role,full_name,department,graduation_year,company,job_title,skills`
- `role` STUDENT or ALUMNI. `skills` separated by `;`. `company`/`job_title` only used for ALUMNI.

`ImportResult = {total, created, failed, rows: [{line, email, status: "CREATED"|"FAILED", error?, activationToken?}]}`

## Profiles
```
AlumniDetails   = {company, jobTitle, location, yearsExperience, openToMentoring, openToReferrals}
ProfileResponse = {userId, email (null unless it is you or you are ADMIN), role, fullName, headline, bio,
                   department, graduationYear, linkedinUrl, skills: string[], alumni: AlumniDetails | null, updatedAt}
UpdateProfileRequest = {fullName (required, <=120), headline?, bio?, department?, graduationYear?, linkedinUrl?,
                        skills: string[] (<=30), alumni?: AlumniDetails (ignored unless you are ALUMNI)}
```
| Method | Path | Who | Response |
|---|---|---|---|
| GET | /api/profiles/me | any | `ProfileResponse` (404 if not created yet) |
| PUT | /api/profiles/me | any | `ProfileResponse` (creates or updates) |
| GET | /api/profiles/{userId} | any | `ProfileResponse` |

## Alumni directory (any logged-in user)
`DirectoryEntry = {userId, fullName, headline, department, graduationYear, company, jobTitle, location, skills, openToMentoring, openToReferrals}`

| GET | /api/directory?q=&skill=&company=&graduationYear=&page=&size= | `PageResponse<DirectoryEntry>` |
|---|---|---|

`q` matches name, headline, company or job title (case-insensitive). Only ALUMNI with a profile and not DISABLED.

## Resumes (STUDENT, ALUMNI)
```
ParsedResume   = {fullName, email, phone, headline, summary, skills: string[],
                  education: [{institution, degree, year}],
                  experience: [{company, title, startDate, endDate, summary}],
                  totalYearsExperience, mode: "claude"|"offline"}
ResumeResponse = {id, originalFilename, sizeBytes, status: "UPLOADED"|"PARSED"|"FAILED",
                  parsed: ParsedResume | null, errorMessage, uploadedAt, parsedAt}
```
| Method | Path | Body | Response |
|---|---|---|---|
| POST | /api/resumes | multipart `file` (.pdf or .txt, max 2 MB) | 201 `ResumeResponse` (parsing runs during the request) |
| GET | /api/resumes/me | | `ResumeResponse[]` newest first |
| GET | /api/resumes/{id} | | `ResumeResponse` (own only) |
| POST | /api/resumes/{id}/apply-to-profile | | `ProfileResponse` (adds parsed skills; fills empty name/headline) |
| DELETE | /api/resumes/{id} | | 204 |

## Mentor matching (STUDENT)
`MentorMatch = {alumni: DirectoryEntry, score (0..1), breakdown: {skills, similarity, department}, sharedSkills: string[], reasons: string[]}`

| GET | /api/mentors/matches?limit=10 | `MentorMatch[]` best first (400 if you have no profile yet) |
|---|---|---|

## Referrals
Status: `REQUESTED` -> `ACCEPTED` -> `REFERRED`; `REQUESTED|ACCEPTED` -> `DECLINED`; `REQUESTED` -> `WITHDRAWN` (student);
`REQUESTED` -> `EXPIRED` (automatic after 14 days).
```
ReferralResponse = {id,
  student: {userId, fullName, email (only after ACCEPTED, else null)},
  alumni:  {userId, fullName, company, jobTitle, email (only after ACCEPTED, else null)},
  company, jobTitle, jobUrl, message, responseNote, status,
  allowedActions: ("ACCEPT"|"DECLINE"|"REFER"|"WITHDRAW")[]   // for the caller
  createdAt, updatedAt}
```
| Method | Path | Who | Body | Response |
|---|---|---|---|---|
| POST | /api/referrals | STUDENT | `{alumniId, company, jobTitle, jobUrl?, message (20..2000)}` | 201 `ReferralResponse` (409 if an open request to this alumnus exists) |
| POST | /api/referrals/draft | STUDENT | `{alumniId, company, jobTitle, jobUrl?, note?}` | `{message, mode}` (AI draft, not saved) |
| GET | /api/referrals?box=sent\|received&status= | STUDENT uses sent, ALUMNI uses received | | `ReferralResponse[]` newest first |
| GET | /api/referrals/{id} | the two people involved | | `ReferralResponse` |
| POST | /api/referrals/{id}/accept | ALUMNI (receiver) | `{note?}` | `ReferralResponse` |
| POST | /api/referrals/{id}/decline | ALUMNI (receiver) | `{note?}` | `ReferralResponse` |
| POST | /api/referrals/{id}/refer | ALUMNI (receiver) | `{note?}` | `ReferralResponse` |
| POST | /api/referrals/{id}/withdraw | STUDENT (sender) | `{note?}` | `ReferralResponse` |
An action not allowed in the current status returns 409.

## Career Q&A with citations (any logged-in user)
| POST | /api/qa/ask | `{question (5..500)}` | `{answer, mode, sources: [{index, documentId, title, chunkId, snippet, score}]}` |
|---|---|---|---|
The answer cites sources as `[1]`, `[2]` matching `sources[].index`. If nothing relevant is found the answer says so and `sources` is empty.

## Knowledge base (ADMIN)
`KnowledgeDocument = {id, title, source, chunkCount, indexed, createdAt}`

| Method | Path | Body | Response |
|---|---|---|---|
| GET | /api/knowledge/documents | | `KnowledgeDocument[]` |
| POST | /api/knowledge/documents | `{title, source?, content (50..200000)}` | 201 `KnowledgeDocument` |
| DELETE | /api/knowledge/documents/{id} | | 204 |
| POST | /api/knowledge/reindex | | `{documents, chunks}` |

## Notifications (any logged-in user)
`Notification = {id, type, message, link, read, createdAt}` (`link` is a UI route such as `/referrals`)

| Method | Path | Response |
|---|---|---|
| GET | /api/notifications?unreadOnly=false | `Notification[]` newest first (max 50) |
| GET | /api/notifications/unread-count | `{count}` |
| POST | /api/notifications/{id}/read | 204 |
| POST | /api/notifications/read-all | 204 |

## Admin (ADMIN)
| Method | Path | Response |
|---|---|---|
| GET | /api/admin/stats | `{usersByRole: {STUDENT, ALUMNI, ADMIN}, activeUsers, referralsByStatus: {REQUESTED: n, ...}, resumesParsed, knowledgeDocuments, aiCalls: {total, failed, avgLatencyMs}}` |
| GET | /api/admin/audit?page=&size= | `PageResponse<{id, actorId, actorEmail, action, targetType, targetId, details, createdAt}>` |
| GET | /api/admin/ai-calls?page=&size= | `PageResponse<{id, userId, feature, mode, success, latencyMs, error, createdAt}>` |
| GET | /api/admin/ai-health | `{reachable, mode, embeddingProvider}` |

## Demo data (fake)
With the `demo` Spring profile the backend seeds fake users (all password `Demo-Pass-1`):
`admin@example.com` (password `ChangeMe-Local-1`), `student1@example.com` .. `student8@example.com`,
`alumni1@example.com` .. `alumni24@example.com`, plus knowledge documents for the fictional
"Example Institute of Technology".
