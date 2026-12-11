"""
Serves the trained mentor-ranking model. Loaded once, on first use.
No model file (not trained yet, or a bad deploy) -> falls back to the weighted rule, so ranking never breaks.
"""

import logging
import os
from functools import lru_cache
from pathlib import Path

import joblib
import numpy as np

from .mentor_features import FEATURE_NAMES, build_features, heuristic_score
from .schemas import MentorRankRequest, MentorRankResponse, RankedMentor

log = logging.getLogger(__name__)
DEFAULT_PATH = Path(__file__).resolve().parent.parent / "models" / "mentor_ranker.joblib"


@lru_cache
def load_model() -> dict | None:
    path = Path(os.getenv("MENTOR_MODEL_PATH", str(DEFAULT_PATH)))
    if not path.is_file():
        log.warning("No mentor model at %s; using the weighted rule", path)
        return None
    bundle = joblib.load(path)
    if bundle.get("features") != FEATURE_NAMES:
        log.error("Model %s was trained on different features; using the weighted rule", bundle.get("version"))
        return None
    log.info("Loaded mentor model %s", bundle["version"])
    return bundle


def rank(request: MentorRankRequest) -> MentorRankResponse:
    student = request.student.model_dump()
    rows = [build_features(student, c.model_dump(), c.similarity) for c in request.candidates]
    bundle = load_model()
    if bundle and rows:
        scores = bundle["model"].predict_proba(np.array(rows))[:, 1]
        scored_by = bundle["version"]
    else:
        scores = [heuristic_score(r) for r in rows]
        scored_by = "weighted-rule"
    ranked = sorted((RankedMentor(id=c.id, score=round(float(s), 4)) for c, s in zip(request.candidates, scores)),
                    key=lambda m: -m.score)
    return MentorRankResponse(scored_by=scored_by, mentors=ranked)
