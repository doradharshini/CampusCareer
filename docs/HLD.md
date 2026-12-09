# High-Level Design: CampusCareer AI

System-level view: components, data flow, deployment, and why each major choice was made.
For table-by-table schema and algorithm-level detail, see [`LLD.md`](LLD.md).

## 1. Goals and non-goals

**Goals**
- A single-college alumni/career platform for four roles — student, alumni, teacher, admin.
- Real, grounded AI features (resume parsing, mentor matching, cited Q&A, referral drafting),
  never a feature that only works "if the demo gods are kind" — every AI feature has an offline fallback.
- Learn and demonstrate production patterns: service boundaries, event-driven notifications,
  idempotent consumers, state machines, auditability — not just CRUD.

**Non-goals**
- Multi-college / multi-tenant (one college's data model, by design — see §6).
- Real email delivery, payments, or production authentication providers (OAuth/SSO) — out of scope for a
  learning project; demo-mode activation links are shown directly in the UI instead of emailed.
- High-scale distributed deployment — this runs as a handful of services on one machine / one small cluster,
  not sharded across regions.

## 2. System context

```mermaid
C4Context
    title CampusCareer AI — system context
    Person(student, "Student")
    Person(alumnus, "Alumnus")
    Person(teacher, "Teacher")
    Person(admin, "Admin")
    System(campuscareer, "CampusCareer AI", "Alumni + career platform")
    System_Ext(claude, "Claude API", "Optional — resume parsing, Q&A, referral drafts")

    Rel(student, campuscareer, "Uses")
    Rel(alumnus, campuscareer, "Uses")
    Rel(teacher, campuscareer, "Uses")
    Rel(admin, campuscareer, "Administers")
    Rel(campuscareer, claude, "Calls when credentials present")
```

## 3. Component view

```mermaid
flowchart TB
    subgraph Client
        UI["Angular UI (4200)<br/>standalone components, signals"]
    end

    subgraph "Core domain"
        BE["campuscareer-backend (8080)<br/>Spring Boot modular monolith"]
        PG1[("PostgreSQL — schema: public")]
    end

    subgraph "Learning domain"
        CP["classroom-prep-service (8082)<br/>Spring Boot"]
        PG2[("PostgreSQL — schema: classroom")]
    end

    subgraph "AI domain"
        AI["campuscareer-ai (8001)<br/>FastAPI, stateless"]
        CL["Claude API"]
    end

    subgraph Messaging
        KF{{"Kafka (KRaft, single broker)"}}
    end

    UI -->|"REST, Bearer JWT"| BE
    UI -->|"REST, same JWT"| CP
    BE -->|"REST + internal token"| AI
    AI -.->|"optional"| CL
    BE --> PG1
    CP --> PG2
    CP -->|"outbox → relay"| KF
    KF -->|"consume, idempotent"| BE

    style UI fill:#fce7f3,stroke:#be185d
    style BE fill:#dbeafe,stroke:#1d4ed8
    style CP fill:#e0e7ff,stroke:#4338ca
    style AI fill:#fef3c7,stroke:#b45309
    style KF fill:#f3e8ff,stroke:#7e22ce
```

| Component | Tech | Responsibility |
|---|---|---|
| `campuscareer-ui` | Angular 21 | All UI, role-based routing/guards, calls both backend services through one dev proxy |
| `campuscareer-backend` | Spring Boot 4.2 / Java 25 | Auth, users, profiles, directory, mentor matching, referrals, RAG knowledge base, notifications, audit, AI call logging, admin |
| `campuscareer-ai` | FastAPI / Python 3.14 | Stateless text-in/JSON-out: resume parsing, embeddings, Q&A generation, referral drafting |
| `classroom-prep-service` | Spring Boot / Java 25 | Classroom (classes, lessons, assignments, grading) and Prep (quizzes, question bank, interview practice) |
| PostgreSQL 17 | — | System of record for both services (separate schemas, same instance in dev) |
| Kafka (KRaft) | apache/kafka:4.4.0 | Decouples classroom events from backend notifications |
| Claude API | — | Optional LLM backend; system runs fully offline without it |

## 4. Why these choices

| Decision | Rationale |
|---|---|
| **Modular monolith for the core domain**, not microservices-by-default | Auth, profiles, referrals, and RAG all share one transactional boundary and change together at this stage. Splitting them now would mean distributed transactions and network calls for no real benefit — "no unnecessary microservices, split only with a reason" (see `classroom-prep-service` for the one case that did have a reason). |
| **`classroom-prep-service` as a separate service** | Genuinely different domain (learning/grading vs. alumni/referrals), independently deployable, and deliberately used to practice service-to-service JWT trust and event-driven integration without a shared database. |
| **Python/FastAPI for the AI service, not a Java LLM library** | Keeps AI code where Python's ecosystem (prompt handling, Anthropic SDK, simple to swap models) is strongest, while the stateless HTTP boundary means the backend doesn't care what language serves `/parse-resume` or `/qa`. |
| **Offline fallback for every AI feature** | A demo, test run, or cost-conscious deploy must never be a dead end. `AI_MODE=auto\|claude\|offline` in `campuscareer-ai/app/config.py` controls this; tests always run in `offline` mode (free, deterministic). |
| **JWT (HS256) shared between backend and classroom-prep-service, no SSO/OAuth** | `classroom-prep-service` validates, never issues, tokens — login stays in exactly one place. Avoids a federated-identity system that isn't needed for one college's two services. |
| **Kafka for classroom → backend events, not a direct HTTP call** | Decouples the two services' availability (the classroom service can post a lesson even if the backend is briefly down) and gives natural retry/backoff/ordering per class via partitioning on `message_key`. |
| **Transactional outbox + idempotent consumer**, not "publish then save" | Kafka is at-least-once delivery. Writing the outbox row in the same DB transaction as the business change guarantees the event is never lost; `processed_events` on the consumer side guarantees a redelivered event is never double-applied. See [`LLD.md §5`](LLD.md#5-event-driven-notifications-outbox--kafka--idempotent-consumer). |
| **Cosine similarity in Java over `REAL[]`, not pgvector** | At the demo's data volume (a few thousand knowledge chunks) a brute-force scan is fast enough and needs zero extra infrastructure. The schema comment in `V5__create_knowledge_base.sql` documents the exact one-line migration to `vector(384)` + HNSW index if volume grows — the design doesn't have to change, only the storage. |
| **Explicit state machine for referrals** (`ReferralStatus.next()` / `canMoveTo()`) | Every valid transition is declared once; every controller/service asks the enum instead of re-deriving business rules with scattered if-checks. See [`LLD.md §4`](LLD.md#4-referral-request-state-machine). |
| **Flyway over Hibernate `ddl-auto`** | Every schema change is a reviewable, ordered, versioned SQL file (`V1`...`V8` / classroom `V1`...`V3`) — required for any real deployment and for understanding how the schema evolved. |

## 5. Deployment view (local / demo)

```mermaid
flowchart LR
    subgraph "Developer machine"
        direction TB
        UIproc["node (ng serve)<br/>:4200"]
        BEproc["java (Spring Boot)<br/>:8080"]
        CPproc["java (Spring Boot)<br/>:8082"]
        AIproc["python (uvicorn)<br/>:8001"]
        PGproc[("postgres<br/>:5432")]
        KFproc{{"docker: kafka<br/>:9092"}}
    end
    UIproc --> BEproc
    UIproc --> CPproc
    BEproc --> AIproc
    BEproc --> PGproc
    CPproc --> PGproc
    CPproc --> KFproc
    KFproc --> BEproc
```

No containers for the Java/Python/Node processes in dev (run directly for fast iteration); only Kafka runs
in Docker (`docker-compose.yml`) since standing up a broker by hand isn't worth it. A production deployment
would containerize every process behind a reverse proxy/API gateway and run managed Postgres + managed Kafka
(or a cloud Pub/Sub equivalent) — the component boundaries above don't change, only how each box is hosted.

## 6. Key cross-cutting concerns

- **Security**: Bearer JWT (HS256) on every endpoint except login/activate; role checks (`STUDENT`,
  `ALUMNI`, `TEACHER`, `ADMIN`) enforced at the controller layer; `classroom-prep-service` independently
  validates the same token/issuer rather than trusting a network boundary.
- **Auditability**: every admin-sensitive action writes an append-only `audit_log` row; every AI call writes
  an `ai_call_log` row (feature, mode, latency, success) — this is how AI cost/behavior is watched, not guessed.
- **Resilience**: AI service outage degrades to `offline` mode rather than failing requests; Kafka outage
  degrades to "no live bell notification" (classroom still fully functional) rather than blocking writes,
  because events go to the outbox first and are relayed asynchronously.
- **Testability**: 150+ tests across 4 modules; AI service tests always run offline (no API cost, deterministic).

## 7. Open items / known limits

- Single-college, single-tenant data model (see `docs/project-ideas-considered.md` for alternatives considered).
- No real email delivery — activation/reset links are shown in the UI directly (acceptable for a local demo).
- Brute-force vector search — fine at current scale, documented upgrade path to pgvector exists.
- No production-grade secrets management configured yet (local `.env`/defaults only).
