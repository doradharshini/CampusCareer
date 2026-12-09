# CampusCareer AI

Single-college alumni platform (student / alumni / admin) with AI features:
**resume parser**, **mentor matching**, **cited career Q&A (RAG)** and a **referral request assistant**.
All demo data is fake (invented people, companies and the fictional "Example Institute of Technology").

## Architecture (modular monolith + one AI service)
```
Angular UI (4200) --/api proxy--> Spring Boot backend (8080) --HTTP + internal token--> Python AI service (8001)
                                         |                                                   |
                                   PostgreSQL 17 (all data)                         Claude API (optional)
```
- **Backend** owns every table and every business rule (auth, roles, profiles, referrals, audit, AI call log).
- **AI service** is stateless: text in, JSON out. With Claude credentials it uses Claude (`claude-opus-5-5`);
  without them it runs an offline mode (regex resume parser, hashing embeddings, extractive answers), so the app always works.
- API contract: `docs/api-contract.md`.

## Run it locally (three terminals, PowerShell)
Prerequisites: JDK 25, Python 3.14, Node 22, PostgreSQL 17 with database/user `campuscareer` (password `localdev`).

1. AI service
   ```powershell
   cd campuscareer-ai
   py -3.14 -m venv .venv; .\.venv\Scripts\pip install -r requirements.txt   # first time only
   .\.venv\Scripts\python -m uvicorn app.main:app --port 8001
   ```
   Optional real AI: `ant auth login` (or set `ANTHROPIC_API_KEY`) before starting. Check `http://localhost:8001/health` (`"mode":"claude"`).
2. Backend (the `demo` profile seeds fake users and documents once)
   ```powershell
   cd campuscareer-backend
   $env:JAVA_HOME='C:\Program Files\Java\jdk-25.0.4'
   .\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=demo"
   ```
3. UI
   ```powershell
   cd campuscareer-ui
   npm install   # first time only
   npm start     # http://localhost:4200
   ```

Demo logins: `admin@example.com` / `ChangeMe-Local-1`, `student1..8@example.com` and `alumni1..24@example.com` / `Demo-Pass-1`.

## Tests
- Backend: `.\mvnw.cmd test` (46 tests)
- AI service: `.\.venv\Scripts\python -m pytest` (8 tests, offline mode, no API cost)
- UI: `npx ng test --watch=false` (15 tests)

## Modules
- `campuscareer-backend`: Spring Boot 4.2 / Java 25. Packages: `auth`, `user`, `profile`, `importer`, `resume`, `mentor`,
  `referral`, `knowledge` (RAG), `notification`, `audit`, `ai` (client + call log), `admin`, `demo`.
- `campuscareer-ai`: FastAPI. `embeddings.py`, `resume_parser.py`, `qa.py`, `referral.py`, `llm.py` (the only Claude caller).
- `campuscareer-ui`: Angular 21 (standalone components, signals). See its README.
