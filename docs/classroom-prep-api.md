# classroom-prep-service: design and API

Second service of the CampusCareer platform. **Classroom** (classes, lessons, announcements, assignments)
and **Prep** (question bank, quizzes, progress, interview practice). No AI.

## How it fits

```
Angular (4200) --/api/classroom, /api/prep--> classroom-prep-service (8082) --> PostgreSQL schema "classroom"
             \--/api/* (everything else)----> campuscareer-backend  (8080) --> PostgreSQL schema "public"
```

- **Login stays in campuscareer-backend.** It signs an HS256 JWT (`sub` = user id, `role`, `email`).
  This service only *checks* the token with the same secret (`learning.jwt.secret` = `campuscareer.jwt.secret`)
  and issuer `https://api.campuscareer.example`. It never issues tokens.
- **Own schema, no cross-service joins.** User ids are plain numbers (no foreign keys to `users`).
  The email from the token is copied into rows that need a name (enrollments, submissions, attempts).
- **New role TEACHER** in campuscareer-backend (Flyway V7). Demo profile seeds teacher1/teacher2@example.com.
- Why a separate service: different domain from alumni/referrals, separate deploy, and it teaches
  token sharing and service boundaries. Classroom and Prep stay as two packages inside one service:
  no reason yet to split them further.

## Roles

| Role    | Classroom                                   | Prep                                                    |
|---------|---------------------------------------------|---------------------------------------------------------|
| TEACHER | create/manage own classes, grade            | question bank, build/publish quizzes, see results       |
| STUDENT | join with code, read, submit                | take quizzes, see own results/progress, rate interview  |
| ADMIN   | everything                                  | everything (also edits "system" seeded content)         |
| ALUMNI  | 403                                         | 403                                                     |

`@PreAuthorize` checks the role; services check ownership ("teacher OF THIS class") through `ClassAccess`.

## Endpoints

Classroom (`/api/classroom`)

| Method | Path | Who | Notes |
|---|---|---|---|
| GET | /classes | all | teacher: own, student: joined, admin: all |
| POST | /classes | TEACHER | `{name, subject?, description?}` -> 201 with `joinCode` |
| GET/PUT | /classes/{id} | member / manager | `joinCode` only shown to managers |
| POST | /classes/{id}/join-code/reset | manager | old code stops working |
| POST | /join | STUDENT | `{code}`, case-insensitive, idempotent |
| GET | /classes/{id}/students | manager | |
| DELETE | /classes/{id}/students/{studentId} | manager, or the student (leave) | |
| GET/POST | /classes/{id}/lessons | member / manager | POST is multipart: `title`, `body?`, `linkUrl?`, `file?` |
| DELETE | /lessons/{id} | manager | file deleted after commit |
| GET | /lessons/{id}/file | member | always `Content-Disposition: attachment` |
| GET/POST | /classes/{id}/announcements | member / manager | `{message}` |
| DELETE | /announcements/{id} | manager | |
| GET/POST | /classes/{id}/assignments | member / manager | `{title, instructions?, dueAt?, maxPoints?=100}` |
| GET/DELETE | /assignments/{id} | member / manager | student view has `mine` (state, points, feedback) |
| PUT | /assignments/{id}/submission | STUDENT | multipart `text?`, `file?`; late allowed but flagged; 409 once graded |
| GET | /assignments/{id}/submissions | manager | |
| POST | /submissions/{id}/grade | manager | `{points, feedback?}`, points <= maxPoints |
| GET | /submissions/{id}/file | owner student or manager | |

Prep (`/api/prep`)

| Method | Path | Who | Notes |
|---|---|---|---|
| GET | /questions?subject&topic&page&size | TEACHER, ADMIN | contains answers, so never for students |
| GET | /questions/subjects | TEACHER, ADMIN | |
| POST/PUT/DELETE | /questions[/{id}] | owner or admin | 409 if the question is used in a quiz |
| GET | /quizzes | all | student: published + (open or own class) with `bestPercent`, `openAttemptId` |
| POST | /quizzes | TEACHER, ADMIN | `{title, subject?, classId?, timeLimitMinutes, questionIds[]}` (draft) |
| GET | /quizzes/{id} | owner | with answers |
| POST | /quizzes/{id}/publish, /unpublish | owner | |
| DELETE | /quizzes/{id} | owner | 409 once anyone attempted it |
| GET | /quizzes/{id}/results | owner | submitted attempts |
| POST | /quizzes/{id}/attempts | STUDENT | start or continue (same attempt, timer not reset); hidden quiz = 404 |
| POST | /attempts/{id}/submit | owner student | `{answers:[{questionId, chosenIndex}]}`; scored on server; 409 on second submit |
| GET | /attempts/{id} | owner student or quiz owner | result with right answers and explanations |
| GET | /attempts/mine | STUDENT | |
| GET | /progress | STUDENT | accuracy by subject/topic; weak = >= 3 answers and < 60% |
| GET | /interview?category, /interview/categories | all | student items include own `status` |
| POST/DELETE | /interview[/{id}] | TEACHER, ADMIN | |
| PUT | /interview/{id}/status | STUDENT | `NOT_STARTED` / `PRACTICING` / `CONFIDENT` |

Errors use the same RFC 9457 problem details as campuscareer-backend.

## Design points worth explaining in an interview

- **Server-side scoring**: the browser only sends choices; `Scoring` marks them. Out-of-range index = skipped.
- **One open attempt**: partial unique index `uq_attempt_open ... WHERE status = 'IN_PROGRESS'`.
- **Double submit**: status check + `@Version` optimistic lock on `attempts` -> loser gets 409.
- **Timer**: the server stores `started_at`; late = after deadline + 30 s grace. The browser clock does not matter.
- **Files**: allow-list of extensions, random UUID name on disk, download only after an access check,
  `attachment` disposition, delete the old file only *after commit*, delete the new file if the DB write fails.
- **Links**: only `http`/`https` accepted (no `javascript:` links).
- **Join codes**: `SecureRandom`, no look-alike characters, UNIQUE column as the final guard.
- **Progress**: one `GROUP BY` query in the database (`TopicStat`), then pure Java (`ProgressCalculator`).

## Events: Kafka (Classroom -> bell notifications)

- Topic `classroom-events` (3 partitions, key = class id so one class stays in order), dead letters in `classroom-events.DLT`.
- Event types: `LESSON_POSTED`, `ANNOUNCEMENT_POSTED`, `ASSIGNMENT_CREATED`, `SUBMISSION_GRADED` (that student only),
  `QUIZ_PUBLISHED` (class quizzes, first publish only). JSON: eventId, type, occurredAt, classId, className, recipientIds, title, link.
- **Producer (this service)**: transactional outbox. `EventPublisher` (`Propagation.MANDATORY`) inserts into
  `classroom.outbox_events` in the same transaction as the change. `OutboxRelay` (`@Scheduled`, every 2 s) sends unsent rows
  oldest first, waits for the ack (`acks=all`, idempotent producer), marks them sent, stops at the first failure.
  Delivery = at least once.
- **Consumer (backend)**: `ClassroomEventListener` -> `ClassroomEventHandler`: one transaction stores the event id in
  `processed_events` (V8) and creates notifications, so duplicates are skipped. Unknown fields/types are ignored (tolerant reader).
  Errors: 3 retries 1 s apart, then the DLT; bad JSON / missing fields go to the DLT at once.
- `KAFKA_ENABLED=false` (both services): no relay, no listener; events wait in the outbox, nothing is lost.
- Lesson: Build page, "Base 11: Kafka events".

## Run

```
# Kafka (Docker, KRaft, port 9092)
docker compose up -d kafka
# backend (8080) with demo data incl. teachers
cd campuscareer-backend && mvnw spring-boot:run -Dspring-boot.run.profiles=demo
# classroom-prep-service (8082) with demo question bank, quizzes, interview questions
cd classroom-prep-service && mvnw spring-boot:run -Dspring-boot.run.profiles=demo
# UI (proxy sends /api/classroom and /api/prep to 8082)
cd campuscareer-ui && npx ng serve
```

Demo logins (password `Demo-Pass-1`): teacher1@example.com, student1@example.com. Admin: admin@example.com.
Files go to `classroom-prep-service/data/classroom-files` (git-ignored).
