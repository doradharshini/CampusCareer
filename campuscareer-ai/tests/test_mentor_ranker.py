from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app import mentor_ranker
from app.main import app
from app.mentor_features import FEATURE_NAMES, build_features, heuristic_score
from ml.generate_data import generate
from ml.train import train

client = TestClient(app)
AUTH = {"X-Internal-Token": "test-token"}

STUDENT = {"skills": ["Java", "Spring Boot", "SQL"], "department": "CSE", "headline": "Aspiring Backend Engineer",
           "gradYear": 2027}
GOOD = {"id": 1, "skills": ["java", "spring boot", "sql", "kafka"], "department": "CSE",
        "jobTitle": "Backend Engineer", "yearsExperience": 3, "gradYear": 2022,
        "pastRequests": 20, "pastAccepted": 18, "openRequests": 1, "similarity": 0.8}
POOR = {"id": 2, "skills": ["figma", "css"], "department": "MECH", "jobTitle": "Designer", "yearsExperience": 16,
        "gradYear": 2009, "pastRequests": 40, "pastAccepted": 2, "openRequests": 14, "similarity": 0.1}


@pytest.fixture(autouse=True)
def fresh_model_cache():
    mentor_ranker.load_model.cache_clear()
    yield
    mentor_ranker.load_model.cache_clear()


@pytest.fixture
def trained_model(tmp_path, monkeypatch) -> Path:
    import csv
    rows = generate(n_students=120, n_alumni=80, requests_per_student=10, seed=1)
    data = tmp_path / "rows.csv"
    with data.open("w", newline="") as fh:
        writer = csv.DictWriter(fh, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
    train(data_path=data, model_dir=tmp_path, verbose=False)
    monkeypatch.setenv("MENTOR_MODEL_PATH", str(tmp_path / "mentor_ranker.joblib"))
    return tmp_path


def test_features_follow_the_declared_order():
    f = dict(zip(FEATURE_NAMES, build_features(
        {"skills": ["Java", "SQL"], "department": "cse", "headline": "backend engineer"},
        {"skills": ["java"], "department": "CSE", "job_title": "Backend Engineer",
         "past_requests": 8, "past_accepted": 6}, similarity=1.7)))
    assert f["skill_coverage"] == 0.5
    assert f["same_department"] == 1.0
    assert f["similarity"] == 1.0  # clamped
    assert f["title_match"] == 1.0
    assert f["acceptance_rate"] == 0.7  # (6 + 1) / (8 + 2)


def test_weighted_rule_matches_the_backend_weights():
    features = build_features({"skills": ["a", "b"], "department": "IT"},
                              {"skills": ["a"], "department": "IT"}, similarity=0.4)
    assert heuristic_score(features) == pytest.approx(0.5 * 0.5 + 0.35 * 0.4 + 0.15)


def test_without_a_model_ranking_falls_back_to_the_weighted_rule(tmp_path, monkeypatch):
    monkeypatch.setenv("MENTOR_MODEL_PATH", str(tmp_path / "missing.joblib"))
    body = client.post("/v1/mentor/rank", json={"student": STUDENT, "candidates": [POOR, GOOD]}, headers=AUTH).json()
    assert body["scoredBy"] == "weighted-rule"
    assert [m["id"] for m in body["mentors"]] == [1, 2]


def test_trained_model_ranks_the_good_mentor_first(trained_model):
    body = client.post("/v1/mentor/rank", json={"student": STUDENT, "candidates": [POOR, GOOD]}, headers=AUTH).json()
    assert body["scoredBy"].startswith("mentor-ranker-")
    assert [m["id"] for m in body["mentors"]] == [1, 2]
    assert 0 <= body["mentors"][1]["score"] <= body["mentors"][0]["score"] <= 1


def test_training_reports_test_metrics_against_the_baseline(trained_model):
    import json
    report = json.loads((trained_model / "mentor_ranker_metrics.json").read_text())
    assert set(report["test"]) == {"model", "weighted_rule_baseline"}
    assert 0.5 < report["test"]["model"]["roc_auc"] <= 1


def test_rank_needs_the_internal_token():
    assert client.post("/v1/mentor/rank", json={"student": STUDENT, "candidates": []}).status_code == 401
