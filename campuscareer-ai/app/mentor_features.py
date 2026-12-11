"""
Feature engineering for mentor ranking: turns one (student, alumnus) pair into a row of numbers.

Training (ml/train.py) and serving (app/mentor_ranker.py) both call build_features(), so the model sees
features computed the same way online as it did offline (no training/serving skew).
"""

import math

from .text import tokens

FEATURE_NAMES = [
    "skill_coverage",     # share of the student's skills the alumnus has (the old 0.5-weight rule)
    "skill_jaccard",      # shared skills / all skills of both: penalises alumni who know everything
    "shared_skill_count",
    "same_department",
    "similarity",         # embedding cosine of the two profiles (computed by the caller)
    "title_match",        # student's headline words found in the alumnus's job title ("backend" in "Backend Engineer")
    "years_experience",
    "grad_year_gap",      # recent grads relate better to students; very senior alumni respond less
    "acceptance_rate",    # smoothed past acceptance rate: (accepted + 1) / (requests + 2)
    "log_open_requests",  # how busy the alumnus is right now
]


def _lower(skills: list[str]) -> set[str]:
    return {s.strip().lower() for s in skills if s and s.strip()}


def build_features(student: dict, alumnus: dict, similarity: float) -> list[float]:
    mine, theirs = _lower(student.get("skills", [])), _lower(alumnus.get("skills", []))
    shared = len(mine & theirs)
    union = len(mine | theirs)

    dept_s, dept_a = student.get("department"), alumnus.get("department")
    same_dept = 1.0 if dept_s and dept_a and dept_s.lower() == dept_a.lower() else 0.0

    head = set(tokens(student.get("headline") or ""))
    title = set(tokens(alumnus.get("job_title") or ""))
    title_match = len(head & title) / len(title) if title else 0.0

    grad_s, grad_a = student.get("grad_year"), alumnus.get("grad_year")
    grad_gap = float(abs(grad_s - grad_a)) if grad_s and grad_a else 5.0  # 5 = typical gap when unknown

    requests = alumnus.get("past_requests", 0)
    accepted = alumnus.get("past_accepted", 0)

    return [
        shared / len(mine) if mine else 0.0,
        shared / union if union else 0.0,
        float(shared),
        same_dept,
        max(0.0, min(1.0, similarity)),
        title_match,
        float(alumnus.get("years_experience") or 0.0),
        grad_gap,
        (accepted + 1) / (requests + 2),
        math.log1p(alumnus.get("open_requests", 0)),
    ]


def heuristic_score(features: list[float]) -> float:
    """The hand-tuned rule the backend uses today: 0.5 skills + 0.35 similarity + 0.15 department."""
    f = dict(zip(FEATURE_NAMES, features))
    return 0.5 * f["skill_coverage"] + 0.35 * f["similarity"] + 0.15 * f["same_department"]
