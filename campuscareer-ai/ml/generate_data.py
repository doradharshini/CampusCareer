"""
Generates FAKE mentor-request history (project rule: no real people's data).

Each row = a student sent a mentor request to an alumnus; label = 1 if the alumnus accepted.
The hidden behaviour that decides acceptance is deliberately richer than the backend's weighted rule:
busy or historically unresponsive alumni ignore requests, very senior alumni accept less often, and skill
overlap helps with diminishing returns. A good model should learn these patterns from data alone.

Run: python -m ml.generate_data   (writes ml/data/mentor_requests.csv)
"""

import csv
import math
import random
from pathlib import Path

from app.mentor_features import FEATURE_NAMES, build_features

ROLES = {
    "backend": ("Backend Engineer", ["java", "spring boot", "sql", "rest api", "microservices", "kafka", "docker"]),
    "frontend": ("Frontend Developer", ["angular", "react", "typescript", "html", "css", "rxjs", "figma"]),
    "data": ("Data Scientist", ["python", "pandas", "scikit-learn", "sql", "statistics", "machine learning", "pytorch"]),
    "ml": ("Machine Learning Engineer", ["python", "pytorch", "tensorflow", "nlp", "mlops", "docker", "machine learning"]),
    "devops": ("DevOps Engineer", ["docker", "kubernetes", "terraform", "aws", "gcp", "ci/cd", "linux"]),
    "mobile": ("Android Developer", ["kotlin", "java", "android", "firebase", "rest api", "git"]),
}
DEPARTMENTS = ["CSE", "IT", "ECE", "EEE", "MECH"]
COMMON = ["git", "communication", "dsa", "linux", "sql"]
OUT = Path(__file__).parent / "data" / "mentor_requests.csv"


def _skills(rng: random.Random, role: str, k: int) -> list[str]:
    pool = ROLES[role][1]
    picked = rng.sample(pool, min(k, len(pool)))
    other = rng.choice([r for r in ROLES if r != role])  # people also know a bit outside their role
    picked += rng.sample(ROLES[other][1], 1) + rng.sample(COMMON, 2)
    return sorted(set(picked))


def make_people(rng: random.Random, n_students: int, n_alumni: int) -> tuple[list[dict], list[dict]]:
    students = []
    for i in range(n_students):
        role = rng.choice(list(ROLES))
        students.append({"id": f"s{i}", "role": role, "department": rng.choice(DEPARTMENTS),
                         "headline": f"Aspiring {ROLES[role][0]}", "skills": _skills(rng, role, rng.randint(2, 4)),
                         "grad_year": rng.choice([2026, 2027, 2028])})
    alumni = []
    for i in range(n_alumni):
        role = rng.choice(list(ROLES))
        years = round(rng.uniform(0.5, 18), 1)
        requests = rng.randint(0, 60)
        responsiveness = rng.betavariate(2, 2)  # hidden trait: how often this person says yes
        alumni.append({"id": f"a{i}", "role": role, "department": rng.choice(DEPARTMENTS),
                       "job_title": ("Senior " if years > 6 else "") + ROLES[role][0],
                       "skills": _skills(rng, role, rng.randint(3, 6)), "years_experience": years,
                       "grad_year": 2025 - int(years), "past_requests": requests,
                       "past_accepted": sum(rng.random() < responsiveness for _ in range(requests)),
                       "open_requests": rng.randint(0, 15), "_responsiveness": responsiveness})
    return students, alumni


def fake_similarity(rng: random.Random, student: dict, alumnus: dict) -> float:
    """Stand-in for the embedding cosine: high when roles match, noisy like real embeddings."""
    base = 0.62 if student["role"] == alumnus["role"] else 0.28
    return max(0.0, min(1.0, rng.gauss(base, 0.12)))


def accept_probability(student: dict, alumnus: dict, f: dict) -> float:
    """The hidden 'truth' the model must discover. Never used at training or serving time."""
    z = (-1.2
         + 2.2 * math.sqrt(f["skill_coverage"])           # overlap helps, with diminishing returns
         + 1.4 * f["similarity"]
         + 0.3 * f["same_department"]
         + 0.9 * f["title_match"]
         + 2.5 * (alumnus["_responsiveness"] - 0.5)        # some people simply reply more
         - 0.18 * f["log_open_requests"] ** 2              # busy alumni drop requests
         - (0.12 * (alumnus["years_experience"] - 10) if alumnus["years_experience"] > 10 else 0.0))
    return 1 / (1 + math.exp(-z))


def generate(n_students: int = 500, n_alumni: int = 300, requests_per_student: int = 12,
             seed: int = 42) -> list[dict]:
    rng = random.Random(seed)
    students, alumni = make_people(rng, n_students, n_alumni)
    rows = []
    for s in students:
        for a in rng.sample(alumni, requests_per_student):
            feats = build_features(s, a, fake_similarity(rng, s, a))
            named = dict(zip(FEATURE_NAMES, feats))
            label = int(rng.random() < accept_probability(s, a, named))
            rows.append({"student_id": s["id"], "alumnus_id": a["id"], **named, "accepted": label})
    return rows


def main() -> None:
    rows = generate()
    OUT.parent.mkdir(parents=True, exist_ok=True)
    with OUT.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
    rate = sum(r["accepted"] for r in rows) / len(rows)
    print(f"Wrote {len(rows)} rows to {OUT} (acceptance rate {rate:.1%})")


if __name__ == "__main__":
    main()
