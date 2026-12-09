# Low-Level Design: CampusCareer AI

Module-level detail: schema, sequence diagrams, state machines, and algorithms.
For the system-level view (components, deployment, rationale), see [`HLD.md`](HLD.md).
Full request/response shapes: [`api-contract.md`](api-contract.md) and [`classroom-prep-api.md`](classroom-prep-api.md).

## 1. Database schema — `campuscareer-backend` (schema `public`)

```mermaid
erDiagram
    USERS ||--o| USER_PROFILES : "has"
    USER_PROFILES ||--o{ PROFILE_SKILLS : "has"
    USER_PROFILES ||--o| ALUMNI_PROFILES : "extends (if ALUMNI)"
    USERS ||--o{ REFERRAL_REQUESTS : "student_id"
    USERS ||--o{ REFERRAL_REQUESTS : "alumni_id"
    USERS ||--o{ RESUMES : "owns"
    USERS ||--o{ NOTIFICATIONS : "receives"
    USERS ||--o{ AUDIT_LOG : "actor_id"
    USERS ||--o{ AI_CALL_LOG : "user_id"
    KNOWLEDGE_DOCUMENTS ||--o{ KNOWLEDGE_CHUNKS : "chunked into"

    USERS {
        bigint id PK
        varchar email UK
        varchar password_hash
        varchar role "STUDENT|ALUMNI|TEACHER|ADMIN"
        varchar status "INVITED|ACTIVE|DISABLED"
        timestamptz created_at
    }
    USER_PROFILES {
        bigint user_id PK, FK
        varchar full_name
        varchar headline
        text bio
        varchar department
        int graduation_year
        varchar linkedin_url
    }
    PROFILE_SKILLS {
        bigint user_id PK, FK
        varchar skill PK
    }
    ALUMNI_PROFILES {
        bigint user_id PK, FK
        varchar company
        varchar job_title
        int years_experience
        bool open_to_mentoring
        bool open_to_referrals
    }
    REFERRAL_REQUESTS {
        bigint id PK
        bigint student_id FK
        bigint alumni_id FK
        text message
        varchar status "state machine, see 4"
        timestamptz created_at
    }
    RESUMES {
        bigint id PK
        bigint user_id FK
        varchar status "UPLOADED|PARSED|FAILED"
        jsonb parsed "ParsedResume"
    }
    KNOWLEDGE_DOCUMENTS {
        bigint id PK
        varchar title
        text content
    }
    KNOWLEDGE_CHUNKS {
        bigint id PK
        bigint document_id FK
        int chunk_index
        text content
        real_array embedding "null until indexed"
    }
    NOTIFICATIONS {
        bigint id PK
        bigint user_id FK
        varchar type
        varchar message
        timestamptz read_at
    }
    AUDIT_LOG {
        bigint id PK
        bigint actor_id FK
        varchar action
        varchar target_type
        bigint target_id
    }
    AI_CALL_LOG {
        bigint id PK
        bigint user_id FK
        varchar feature
        varchar mode
        bool success
        int latency_ms
    }
```

Design notes:
- `profile_skills` is one row per `(user_id, skill)`, not a comma-separated string — "who knows Kafka?" is
  an indexed query (`idx_profile_skills_skill` on `lower(skill)`), not a text scan.
- `alumni_profiles` only exists for alumni — student rows never carry empty company/job columns.
- `knowledge_chunks.embedding` is `REAL[]` today (brute-force cosine in Java); the migration comment
  documents the one-line change to `vector(384)` + HNSW if pgvector is added later — see HLD §4.
- `audit_log` and `ai_call_log` are append-only — rows are never updated, only inserted.

## 2. Database schema — `classroom-prep-service` (schema `classroom`)

```mermaid
erDiagram
    CLASSES ||--o{ ENROLLMENTS : "has"
    CLASSES ||--o{ LESSONS : "has"
    CLASSES ||--o{ ANNOUNCEMENTS : "has"
    CLASSES ||--o{ ASSIGNMENTS : "has"
    CLASSES ||--o{ QUIZZES : "optional, class-only"
    ASSIGNMENTS ||--o{ SUBMISSIONS : "receives"
    QUIZZES ||--o{ QUIZ_QUESTIONS : "ordered list"
    QUESTIONS ||--o{ QUIZ_QUESTIONS : "used in"
    QUIZZES ||--o{ ATTEMPTS : "attempted"
    ATTEMPTS ||--o{ ATTEMPT_ANSWERS : "has"
    QUESTIONS ||--o{ ATTEMPT_ANSWERS : "answered"
    INTERVIEW_QUESTIONS ||--o{ INTERVIEW_PROGRESS : "tracked per student"

    CLASSES {
        bigint id PK
        varchar join_code UK
        bigint teacher_id "no FK — owned by backend"
    }
    ENROLLMENTS {
        bigint class_id FK
        bigint student_id "no FK"
        varchar uq_pair UK "(class_id, student_id)"
    }
    ASSIGNMENTS {
        bigint id PK
        bigint class_id FK
        timestamptz due_at
        int max_points
    }
    SUBMISSIONS {
        bigint id PK
        bigint assignment_id FK
        bigint student_id
        int points
        varchar uq_pair UK "(assignment_id, student_id)"
    }
    QUESTIONS {
        bigint id PK
        varchar difficulty "EASY|MEDIUM|HARD"
        text_array options
        int correct_index
    }
    QUIZZES {
        bigint id PK
        bigint class_id FK "nullable = open quiz"
        bool published
        int time_limit_minutes
    }
    ATTEMPTS {
        bigint id PK
        bigint quiz_id FK
        varchar status "IN_PROGRESS|SUBMITTED"
        bigint version "optimistic lock"
        varchar uq_open_attempt "partial unique idx: 1 open attempt per student per quiz"
    }
    OUTBOX_EVENTS {
        bigint id PK
        uuid event_id UK
        varchar message_key "Kafka partition key"
        text payload
        timestamptz published_at "null = unsent"
    }
```

Design notes:
- **No foreign keys to `users`** — this service's tables reference backend user ids as plain `BIGINT`s, with
  email copied alongside where a human-readable name is needed (e.g. `teacher_email`, `student_email`). This
  is deliberate: the two services never share a database, so a real FK is impossible — see HLD §4.
- `uq_attempt_open` is a **partial unique index** (`WHERE status = 'IN_PROGRESS'`) — enforces "at most one
  open attempt per student per quiz" at the database level, not just in application code.
- `attempts.version` is an optimistic-lock column — if a submit request and the time-limit auto-submit race,
  the database rejects the second write instead of double-scoring.

## 3. Mentor matching algorithm

Strategy pattern: each `MatchScorer` returns a 0–1 score and a weight; the matcher sums `score × weight`
across all scorers and ranks alumni by the total. Adding a new signal (e.g. "same city") means adding one
new class — no change to the matcher itself.

```mermaid
flowchart LR
    S["Student profile"] --> M["MentorMatchService"]
    A["Candidate alumnus profiles<br/>(open_to_mentoring = true)"] --> M
    M --> SK["SkillOverlapScorer<br/>weight 0.5"]
    M --> DE["DepartmentScorer<br/>weight ?"]
    M --> PS["ProfileSimilarityScorer<br/>weight ?"]
    SK --> TOTAL["weighted sum"]
    DE --> TOTAL
    PS --> TOTAL
    TOTAL --> RANK["Ranked mentor list"]
```

`SkillOverlapScorer` (the primary signal, weight 0.5): *"what share of the student's skills does this
alumnus also have?"* — e.g. student has 4 skills, alumnus shares 3 → score `0.75`. Case-insensitive set
intersection, O(skills) per candidate.

## 4. Referral request state machine

`ReferralStatus` enum is the single source of truth for valid transitions (`next()` / `canMoveTo()`) — no
code elsewhere re-implements this logic with scattered if-checks.

```mermaid
stateDiagram-v2
    [*] --> REQUESTED: student requests
    REQUESTED --> ACCEPTED: alumnus accepts
    REQUESTED --> DECLINED: alumnus declines
    REQUESTED --> WITHDRAWN: student withdraws
    REQUESTED --> EXPIRED: 14 days, automatic
    ACCEPTED --> REFERRED: alumnus refers
    ACCEPTED --> DECLINED: alumnus declines
    REFERRED --> [*]: final
    DECLINED --> [*]: final
    WITHDRAWN --> [*]: final
    EXPIRED --> [*]: final

    note right of REQUESTED
        AI drafts the request
        message before it's sent
    end note
```

## 5. Event-driven notifications: outbox → Kafka → idempotent consumer

Problem: Kafka is **at-least-once** — a producer crash or retry can deliver the same event twice; writing to
Kafka and the database as two separate steps can also lose an event if the process dies in between.

```mermaid
sequenceDiagram
    participant Teacher
    participant CP as classroom-prep-service
    participant DB1 as classroom schema
    participant Relay as Outbox relay (poller)
    participant Kafka
    participant BE as campuscareer-backend
    participant DB2 as public schema (processed_events)
    participant Student

    Teacher->>CP: POST /api/classroom/.../assignments
    CP->>DB1: INSERT assignment + INSERT outbox_events<br/>(same transaction)
    CP-->>Teacher: 201 Created
    loop poll unpublished rows
        Relay->>DB1: SELECT * FROM outbox_events WHERE published_at IS NULL
        Relay->>Kafka: publish(event, key=message_key)
        Kafka-->>Relay: ack
        Relay->>DB1: UPDATE outbox_events SET published_at = now()
    end
    Kafka->>BE: deliver event (at-least-once)
    BE->>DB2: SELECT 1 FROM processed_events WHERE event_id = ?
    alt already processed (duplicate delivery)
        BE-->>Kafka: ack, skip — no duplicate notification
    else new event
        BE->>DB2: INSERT notification + INSERT processed_events (event_id)<br/>(same transaction)
        BE-->>Kafka: ack
        BE-->>Student: bell notification appears
    end
    opt event handler throws
        BE->>Kafka: nack / retry, eventually → Dead Letter Topic
    end
```

- **Outbox** (`outbox_events`, written in the same DB transaction as the business change) guarantees the
  event is never lost, even if the process crashes right after the HTTP response.
- **Idempotent consumer** (`processed_events`, primary key on `event_id`) guarantees a redelivered event
  never creates a second notification.
- **Partitioning key** = `message_key` (e.g. class id) — events about the same class stay in order; events
  about different classes can process in parallel.
- **Failure path**: a handler exception routes the message to a Dead Letter Topic instead of blocking the
  partition forever or silently dropping the event.

## 6. RAG Q&A pipeline

```mermaid
sequenceDiagram
    participant User
    participant BE as backend (QaService)
    participant AI as campuscareer-ai
    participant DB as knowledge_chunks

    User->>BE: POST /api/knowledge/ask {question}
    BE->>AI: embed(question)
    AI-->>BE: float[] (hashing embedding, offline; or Claude embedding)
    BE->>DB: SELECT all chunk embeddings
    BE->>BE: cosine similarity, rank, take TOP_K=5 where score >= 0.15
    alt no chunk scores >= MIN_SCORE
        BE-->>User: "I could not find this in the college knowledge base..."
    else relevant chunks found
        BE->>AI: generate(question, chunks[1..5])
        AI-->>BE: answer text + citation indices
        BE-->>User: answer with [1][2].. citations linking to source documents
    end
```

Key guardrail: if no chunk clears `MIN_SCORE`, the system **refuses to answer** rather than letting the LLM
guess — this is the concrete mechanism that keeps answers grounded (the whole point of RAG over a bare LLM
call). `TOP_K` and `MIN_SCORE` are constants in `QaService`, tunable without touching the retrieval logic.

## 7. Auth & cross-service trust

```mermaid
sequenceDiagram
    participant UI
    participant BE as campuscareer-backend
    participant CP as classroom-prep-service

    UI->>BE: POST /api/auth/login {email, password}
    BE-->>UI: {accessToken (HS256 JWT), expiresInSeconds}
    UI->>BE: GET /api/profiles/me<br/>Authorization: Bearer <token>
    BE->>BE: validate signature (own secret) + role check
    BE-->>UI: 200 OK
    UI->>CP: GET /api/classroom/my-classes<br/>Authorization: Bearer <token> (same token)
    CP->>CP: validate signature (SAME secret, shared config)<br/>+ issuer check, no DB call to backend
    CP-->>UI: 200 OK
```

`classroom-prep-service` never calls the backend to check a token — it independently validates the same
HS256 secret and issuer (`learning.jwt.secret` = `campuscareer.jwt.secret`), so the two services stay
decoupled at runtime (no synchronous dependency for every request) while trusting one issuer.

## 8. Resume parsing

```mermaid
flowchart LR
    U["Upload .pdf/.txt<br/>max 2 MB"] --> EX["ResumeTextExtractor"]
    EX --> MODE{"Claude creds present?"}
    MODE -->|yes| C["Claude: structured extraction<br/>(name, skills, education, experience)"]
    MODE -->|no| O["Offline: regex/heuristic parser<br/>(section headers, bullet patterns)"]
    C --> P["ParsedResume JSON"]
    O --> P
    P --> ST["Stored as JSONB on resumes.parsed"]
    ST --> UI["Shown in UI, editable by user"]
```

Both paths produce the same `ParsedResume` shape (`mode: "claude"|"offline"` tells the UI which one ran),
so the frontend and downstream features (mentor matching uses parsed skills) never branch on AI availability.
