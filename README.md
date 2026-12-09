# CampusCareer AI

![Java](https://img.shields.io/badge/Java-25-ED8B00?logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.2-6DB33F?logo=springboot&logoColor=white)
![Angular](https://img.shields.io/badge/Angular-21-DD0031?logo=angular&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.14-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)
![Kafka](https://img.shields.io/badge/Kafka-4.4-231F20?logo=apachekafka&logoColor=white)
![Claude](https://img.shields.io/badge/Claude-API-D97757?logo=anthropic&logoColor=white)
![Tests](https://img.shields.io/badge/tests-150%2B-success)
![License](https://img.shields.io/badge/license-MIT-blue)

A single-college alumni and career platform — **student / alumni / teacher / admin** — with real AI features
(not AI-washing): a **resume parser**, **skill-based mentor matching**, a **cited career Q&A (RAG)**, and an
**AI-drafted referral assistant**. Also includes a full **Classroom** (lessons, assignments, grading) and
**Prep** (quizzes, interview practice) suite.

> All demo data is fake — invented people, invented companies, and a fictional "Example Institute of Technology."

---

## Architecture

Modular monolith (backend) + one microservice (classroom/prep) + one stateless AI service, wired with Kafka for
cross-service events.

```mermaid
flowchart LR
    UI["Angular UI<br/>:4200"]
    BE["Spring Boot Backend<br/>:8080<br/>(auth · profiles · referrals · RAG · audit)"]
    AI["Python AI Service<br/>:8001<br/>(FastAPI, stateless)"]
    CP["Classroom + Prep Service<br/>:8082<br/>(Spring Boot)"]
    PG[("PostgreSQL 17")]
    KF{{"Kafka<br/>(KRaft)"}}
    CL["Claude API<br/>(optional)"]

    UI -->|"/api/* (proxy)"| BE
    UI -->|"/api/classroom, /api/prep (proxy)"| CP
    BE -->|"HTTP + internal token"| AI
    AI -.->|"if credentials present"| CL
    BE --> PG
    CP -->|"schema: classroom"| PG
    CP -->|"outbox → relay"| KF
    KF -->|"idempotent consumer"| BE
    BE -->|"bell notifications"| UI

    style UI fill:#fce7f3,stroke:#be185d
    style BE fill:#dbeafe,stroke:#1d4ed8
    style AI fill:#fef3c7,stroke:#b45309
    style CP fill:#e0e7ff,stroke:#4338ca
    style PG fill:#d1fae5,stroke:#047857
    style KF fill:#f3e8ff,stroke:#7e22ce
    style CL fill:#ffe4e6,stroke:#be123c
```

- **Backend** owns every core table and business rule (auth, roles, profiles, referrals, audit, AI call log).
- **AI service** is stateless — text in, JSON out. With Claude credentials it calls Claude
  (`claude-opus-5-5`); without them it runs an **offline mode** (regex resume parser, hashing embeddings,
  extractive answers) so the app always works, demo or not.
- **Classroom/Prep** is a separate Spring Boot service with its own schema. It trusts the backend's JWT
  (same HS256 secret) but never issues tokens itself — no login duplication.
- **Kafka** carries classroom events (new assignment, grade posted, etc.) from the Classroom/Prep service to
  the backend via a transactional outbox + idempotent consumer, which turns them into bell notifications.
- API contract: [`docs/api-contract.md`](docs/api-contract.md) · Classroom/Prep contract:
  [`docs/classroom-prep-api.md`](docs/classroom-prep-api.md)
- **Design docs:** [`docs/HLD.md`](docs/HLD.md) (system-level: components, deployment, rationale) ·
  [`docs/LLD.md`](docs/LLD.md) (module-level: schema, sequence diagrams, algorithms)

---

## User flows

### Student / Alumni journey

```mermaid
flowchart TD
    A["Sign up / Activate account"] --> B["Build profile<br/>(skills, headline, bio)"]
    B --> C["Upload resume"]
    C --> D["AI parses resume<br/>(Claude or offline)"]
    D --> E{"What next?"}
    E -->|"Find a mentor"| F["Browse AI-matched mentors<br/>(skill + department overlap)"]
    E -->|"Ask a career question"| G["RAG Q&A<br/>cited, grounded answers"]
    E -->|"Want a referral"| H["Request referral from an alum"]
    F --> I["Message / connect"]
    H --> J["AI drafts the referral request"]
    J --> K["Referral state machine"]
    G --> L["Browse knowledge base citations"]

    style A fill:#fce7f3,stroke:#be185d
    style D fill:#fef3c7,stroke:#b45309
    style G fill:#fef3c7,stroke:#b45309
    style J fill:#fef3c7,stroke:#b45309
    style K fill:#dbeafe,stroke:#1d4ed8
```

### Referral request — state machine

```mermaid
stateDiagram-v2
    [*] --> REQUESTED
    REQUESTED --> ACCEPTED: accept
    REQUESTED --> DECLINED: decline
    REQUESTED --> WITHDRAWN: withdraw
    REQUESTED --> EXPIRED: 14 days, automatic
    ACCEPTED --> REFERRED: refer
    ACCEPTED --> DECLINED: decline
    REFERRED --> [*]
    DECLINED --> [*]
    WITHDRAWN --> [*]
    EXPIRED --> [*]
```

### Teacher / Classroom + Prep journey

```mermaid
flowchart TD
    T["Teacher creates a class<br/>+ join code"] --> U["Students join with code"]
    U --> V["Teacher posts lessons,<br/>announcements, assignments"]
    V --> W["Students submit work"]
    W --> X["Teacher grades submissions"]
    V -->|"Kafka event"| Y["Backend creates<br/>bell notification"]
    T --> Z["Teacher builds a quiz<br/>(draft → publish)"]
    Z --> AA["Students attempt quiz<br/>(timed, server-scored)"]
    AA --> AB["Progress + weak-topic tracking"]
    AB --> AC["Interview practice mode"]

    style T fill:#e0e7ff,stroke:#4338ca
    style Z fill:#e0e7ff,stroke:#4338ca
    style Y fill:#dbeafe,stroke:#1d4ed8
```

### Admin journey

```mermaid
flowchart LR
    AD["Admin"] --> IM["CSV import<br/>(bulk invite students/alumni)"]
    AD --> KB["Manage knowledge base<br/>(documents for RAG)"]
    AD --> AU["Review audit log"]
    AD --> CALL["Inspect AI call log<br/>(cost / usage tracking)"]
    AD --> ST["View platform stats"]
```

---

## Run it locally

Three terminals (PowerShell). Prerequisites: JDK 25, Python 3.14, Node 22, PostgreSQL 17 with
database/user `campuscareer` (password `localdev`).

**1. AI service**
```powershell
cd campuscareer-ai
py -3.14 -m venv .venv; .\.venv\Scripts\pip install -r requirements.txt   # first time only
.\.venv\Scripts\python -m uvicorn app.main:app --port 8001
```
Optional real AI: set `ANTHROPIC_API_KEY` before starting. Check `http://localhost:8001/health` → `"mode":"claude"`.

**2. Backend** *(the `demo` profile seeds fake users and documents once)*
```powershell
cd campuscareer-backend
$env:JAVA_HOME='C:\Program Files\Java\jdk-25.0.4'
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=demo"
```

**3. Classroom/Prep service**
```powershell
cd classroom-prep-service
.\mvnw.cmd spring-boot:run
```

**4. UI**
```powershell
cd campuscareer-ui
npm install   # first time only
npm start     # http://localhost:4200
```

**5. (optional) Kafka**, for live notifications between services:
```powershell
docker compose up -d kafka
```

Demo logins: `admin@example.com` / `ChangeMe-Local-1`, `student1..8@example.com`,
`alumni1..24@example.com`, `teacher1..2@example.com` / `Demo-Pass-1`.

---

## Tests

| Module | Command | Count |
|---|---|---|
| Backend | `.\mvnw.cmd test` | 51 |
| Classroom/Prep service | `.\mvnw.cmd test` | 39 |
| AI service | `.\.venv\Scripts\python -m pytest` | 9 (offline mode, no API cost) |
| UI | `npx ng test --watch=false` | 15 |

---

## Modules

- **`campuscareer-backend`** — Spring Boot 4.2 / Java 25. Packages: `auth`, `user`, `profile`, `importer`,
  `resume`, `mentor`, `referral`, `knowledge` (RAG), `notification`, `audit`, `ai` (client + call log), `admin`,
  `events` (Kafka consumer), `demo`.
- **`campuscareer-ai`** — FastAPI. `embeddings.py`, `resume_parser.py`, `qa.py`, `referral.py`, `llm.py` (the
  only Claude caller).
- **`campuscareer-ui`** — Angular 21 (standalone components, signals).
- **`classroom-prep-service`** — Spring Boot. Own schema (`classroom`), validates the backend's JWT,
  transactional outbox for Kafka events. See [`docs/classroom-prep-api.md`](docs/classroom-prep-api.md).

---

## Screenshots

*Coming soon — the UI runs locally but this session has no browser automation available to capture
real screenshots or GIFs. See [issue tracker / TODO] to add these.*
