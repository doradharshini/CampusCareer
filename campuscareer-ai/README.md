# campuscareer-ai

Stateless Python service with the AI features of CampusCareer AI. Only the Spring Boot backend calls it
(header `X-Internal-Token`). It stores nothing.

| Endpoint | What it does | Claude mode | Offline mode |
|---|---|---|---|
| `GET /health` | status, mode, embedding provider | | |
| `POST /v1/embed` | texts -> 384-number vectors | (embeddings are never from Claude) | hashing embeddings |
| `POST /v1/resume/parse` | resume text -> structured JSON | structured outputs (JSON schema) | regex + skills list |
| `POST /v1/qa/answer` | question + retrieved chunks -> cited answer | answer citing [n] | best matching sentences |
| `POST /v1/referral/draft` | profiles + job -> message draft | written draft | template |

## Run
```powershell
py -3.14 -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt
.\.venv\Scripts\python -m uvicorn app.main:app --port 8001     # docs at http://localhost:8001/docs
.\.venv\Scripts\python -m pytest                               # tests run offline, no API cost
```

## Settings (environment variables)
| Name | Default | Meaning |
|---|---|---|
| `AI_MODE` | `auto` | `auto` = Claude if credentials exist, `claude`, or `offline` |
| `CLAUDE_MODEL` | `claude-opus-5-5` | model id |
| `AI_INTERNAL_TOKEN` | `local-dev-internal-token` | must match the backend's `campuscareer.ai.internal-token` |
| `EMBEDDING_PROVIDER` | `hashing` | `fastembed` for a real neural model (`pip install fastembed`, then Reindex in the admin UI) |

Claude credentials: `ant auth login` (or set `ANTHROPIC_API_KEY`). If Claude fails (no credit, network, refusal),
each feature falls back to its offline version and the backend's `ai_call_log` shows the mode used.

## Design notes
- `llm.py` is the only file that calls Claude: structured outputs (JSON schema), `effort` low/medium,
  server-side refusal fallbacks (beta), and typed error handling. The SDK retries rate limits itself.
- Untrusted text (resumes, documents, notes) is wrapped in tags and the system prompt says to treat it as data
  (a basic prompt-injection defence). Answers may cite only the sources that were sent; citations are checked.
