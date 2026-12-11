"""
FastAPI app: the HTTP layer of the AI service (the Python equivalent of a Spring @RestController).

Stateless by design: no database. Text comes in, JSON goes out. The Spring Boot backend owns all data
and is the only caller (checked with a shared token).

Run:  uvicorn app.main:app --port 8001
Docs: http://localhost:8001/docs (FastAPI builds the OpenAPI page from the type hints)
"""

import logging
import secrets

from fastapi import Depends, FastAPI, Header, HTTPException, status

from . import mentor_ranker, qa, referral, resume_parser
from .config import get_settings
from .embeddings import create_embedder
from .schemas import (DraftResult, EmbedRequest, EmbedResponse, Health, MentorRankRequest, MentorRankResponse,
                      ParsedResume, QaAnswer, QaRequest, ReferralDraftRequest, ResumeParseRequest)

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s - %(message)s")

app = FastAPI(title="CampusCareer AI service", version="1.0.0")
embedder = create_embedder(get_settings().embedding_dim)


def require_internal_token(x_internal_token: str | None = Header(default=None)) -> None:
    """Dependency (like a Spring filter for these routes). compare_digest avoids leaking the token through timing."""
    expected = get_settings().internal_token
    if x_internal_token is None or not secrets.compare_digest(x_internal_token, expected):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing or invalid internal token")


@app.get("/health", response_model=Health)
def health() -> Health:
    return Health(status="UP", mode=get_settings().mode_name, embedding_provider=embedder.name)


@app.post("/v1/embed", response_model=EmbedResponse, dependencies=[Depends(require_internal_token)])
def embed(request: EmbedRequest) -> EmbedResponse:
    vectors = embedder.embed([t[:8000] for t in request.texts])
    return EmbedResponse(vectors=vectors, dim=embedder.dim, provider=embedder.name)


@app.post("/v1/resume/parse", response_model=ParsedResume, dependencies=[Depends(require_internal_token)])
def parse_resume(request: ResumeParseRequest) -> ParsedResume:
    return resume_parser.parse(request.text)


@app.post("/v1/qa/answer", response_model=QaAnswer, dependencies=[Depends(require_internal_token)])
def answer(request: QaRequest) -> QaAnswer:
    return qa.answer(request.question, request.chunks)


@app.post("/v1/referral/draft", response_model=DraftResult, dependencies=[Depends(require_internal_token)])
def draft_referral(request: ReferralDraftRequest) -> DraftResult:
    return referral.draft(request)


@app.post("/v1/mentor/rank", response_model=MentorRankResponse, dependencies=[Depends(require_internal_token)])
def rank_mentors(request: MentorRankRequest) -> MentorRankResponse:
    return mentor_ranker.rank(request)
