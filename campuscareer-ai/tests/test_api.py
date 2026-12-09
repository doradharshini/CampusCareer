import math

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)
AUTH = {"X-Internal-Token": "test-token"}

RESUME = """Asha Raman
asha.raman@example.com | +91 98765 43210

Summary
Final-year computer science student who enjoys building backend services.

Experience
Backend Intern at Nimbus Cloudworks, Jun 2025 - Aug 2025
Built REST APIs with Java and Spring Boot, stored data in PostgreSQL, deployed with Docker.

Education
B.Tech Computer Science, Example Institute of Technology, 2026

Skills
Java, Spring Boot, PostgreSQL, Docker, Git, Data Structures
"""


def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    return dot / (math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b)))


def test_health_is_public_and_reports_offline_mode():
    body = client.get("/health").json()
    assert body == {"status": "UP", "mode": "offline", "embeddingProvider": "hashing"}


def test_missing_or_wrong_token_is_rejected():
    assert client.post("/v1/embed", json={"texts": ["hi"]}).status_code == 401
    assert client.post("/v1/embed", json={"texts": ["hi"]}, headers={"X-Internal-Token": "nope"}).status_code == 401


def test_embeddings_have_fixed_size_and_similar_texts_are_closer():
    texts = ["How do I apply for an internship?", "Internship application process and approval",
             "Recipe for chocolate cake"]
    body = client.post("/v1/embed", json={"texts": texts}, headers=AUTH).json()
    assert body["dim"] == 384 and len(body["vectors"]) == 3
    question, related, unrelated = body["vectors"]
    assert cosine(question, related) > cosine(question, unrelated)


def test_offline_resume_parser_extracts_the_basics():
    body = client.post("/v1/resume/parse", json={"text": RESUME}, headers=AUTH).json()
    assert body["fullName"] == "Asha Raman"
    assert body["email"] == "asha.raman@example.com"
    assert {"Java", "Spring Boot", "PostgreSQL", "Docker"} <= set(body["skills"])
    assert "Spring" not in body["skills"]  # "Spring Boot" already covers it
    assert body["experience"][0]["company"] == "Nimbus Cloudworks"
    assert body["education"][0]["year"] == "2026"
    assert body["mode"] == "offline"


def test_offline_resume_parser_ignores_a_byte_order_mark():
    # Files saved by Windows tools may start with an invisible BOM (U+FEFF).
    body = client.post("/v1/resume/parse", json={"text": "﻿" + RESUME}, headers=AUTH).json()
    assert body["fullName"] == "Asha Raman"


def test_resume_text_too_short_is_a_validation_error():
    assert client.post("/v1/resume/parse", json={"text": "hi"}, headers=AUTH).status_code == 422


def test_offline_answer_cites_the_matching_chunk():
    chunks = [
        {"id": "1", "title": "Cafeteria", "content": "The cafeteria opens at 8 am and serves lunch until 3 pm."},
        {"id": "2", "title": "Placement Policy",
         "content": "Students with a CGPA of 6.5 or above and no active backlogs are eligible for placements."},
    ]
    body = client.post("/v1/qa/answer", json={"question": "What CGPA is needed to be eligible for placements?",
                                               "chunks": chunks}, headers=AUTH).json()
    assert body["citedIds"] == ["2"]
    assert "[2]" in body["answer"]


def test_offline_answer_admits_when_nothing_matches():
    chunks = [{"id": "1", "title": "Cafeteria", "content": "The cafeteria opens at 8 am and serves lunch daily."}]
    body = client.post("/v1/qa/answer", json={"question": "Who won the football league?", "chunks": chunks},
                       headers=AUTH).json()
    assert body["citedIds"] == []
    assert "could not find" in body["answer"]


def test_offline_referral_draft_mentions_role_company_and_student():
    request = {
        "student": {"fullName": "Asha Raman", "department": "Computer Science", "graduationYear": 2026,
                    "skills": ["Java", "Spring Boot"]},
        "alumni": {"fullName": "Ravi Menon", "company": "Quantra Systems", "jobTitle": "Senior Engineer"},
        "job": {"company": "Quantra Systems", "title": "Software Engineer I"},
    }
    body = client.post("/v1/referral/draft", json=request, headers=AUTH).json()
    assert body["message"].startswith("Hi Ravi")
    assert "Software Engineer I" in body["message"] and "Asha Raman" in body["message"]
