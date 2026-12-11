"""
Trains the mentor-ranking model and compares it with the backend's hand-tuned weighted rule.

Pipeline: load CSV -> split by STUDENT (a student's rows never sit in both train and test, otherwise the
model is graded on people it already saw) -> 5-fold grouped cross-validation to pick a model -> final
evaluation on the untouched test students -> save model + metrics with a version id.

Run: python -m ml.train   (needs ml/data/mentor_requests.csv: python -m ml.generate_data)
"""

import json
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.base import clone
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.inspection import permutation_importance
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, ndcg_score, roc_auc_score
from sklearn.model_selection import GroupKFold, GroupShuffleSplit
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from app.mentor_features import FEATURE_NAMES, heuristic_score

DATA = Path(__file__).parent / "data" / "mentor_requests.csv"
MODEL_DIR = Path(__file__).resolve().parent.parent / "models"
K = 5  # the UI shows the top 5 mentors first, so ranking quality there matters most

CANDIDATES = {
    "logistic_regression": make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000)),
    "random_forest": RandomForestClassifier(n_estimators=300, min_samples_leaf=10, random_state=42, n_jobs=-1),
    "gradient_boosting": HistGradientBoostingClassifier(max_iter=300, learning_rate=0.05, max_leaf_nodes=15,
                                                        l2_regularization=1.0, random_state=42),
}


def ranking_metrics(y: np.ndarray, scores: np.ndarray, groups: np.ndarray, k: int = K) -> dict:
    """Ranking is judged per student: did the alumni we put on top actually accept?"""
    ndcgs, precisions = [], []
    for g in np.unique(groups):
        mask = groups == g
        if y[mask].sum() == 0 or mask.sum() < 2:
            continue  # nobody accepted: every order is equally good, so the student tells us nothing
        ndcgs.append(ndcg_score(y[mask].reshape(1, -1), scores[mask].reshape(1, -1), k=k))
        top = np.argsort(-scores[mask])[:k]
        precisions.append(y[mask][top].mean())
    return {
        "roc_auc": round(float(roc_auc_score(y, scores)), 4),
        "average_precision": round(float(average_precision_score(y, scores)), 4),
        f"ndcg@{k}": round(float(np.mean(ndcgs)), 4),
        f"precision@{k}": round(float(np.mean(precisions)), 4),
    }


def heuristic_scores(X: np.ndarray) -> np.ndarray:
    return np.array([heuristic_score(list(row)) for row in X])


def train(data_path: Path = DATA, model_dir: Path = MODEL_DIR, verbose: bool = True) -> dict:
    df = pd.read_csv(data_path)
    X, y, groups = df[FEATURE_NAMES].to_numpy(), df["accepted"].to_numpy(), df["student_id"].to_numpy()

    train_idx, test_idx = next(GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=7).split(X, y, groups))
    X_tr, y_tr, g_tr = X[train_idx], y[train_idx], groups[train_idx]
    X_te, y_te, g_te = X[test_idx], y[test_idx], groups[test_idx]

    # Model selection on the training students only (the test students stay unseen until the end).
    cv_results = {}
    for name, estimator in CANDIDATES.items():
        fold_scores = []
        for f_tr, f_va in GroupKFold(n_splits=5).split(X_tr, y_tr, g_tr):
            model = clone(estimator).fit(X_tr[f_tr], y_tr[f_tr])
            p = model.predict_proba(X_tr[f_va])[:, 1]
            fold_scores.append(ranking_metrics(y_tr[f_va], p, g_tr[f_va])[f"ndcg@{K}"])
        cv_results[name] = {"cv_ndcg_mean": round(float(np.mean(fold_scores)), 4),
                            "cv_ndcg_std": round(float(np.std(fold_scores)), 4)}
    best_name = max(cv_results, key=lambda n: cv_results[n]["cv_ndcg_mean"])

    model = clone(CANDIDATES[best_name]).fit(X_tr, y_tr)
    test_model = ranking_metrics(y_te, model.predict_proba(X_te)[:, 1], g_te)
    test_baseline = ranking_metrics(y_te, heuristic_scores(X_te), g_te)

    importance = permutation_importance(model, X_te, y_te, scoring="roc_auc", n_repeats=10, random_state=0)
    importances = dict(sorted(((n, round(float(v), 4)) for n, v in zip(FEATURE_NAMES, importance.importances_mean)),
                              key=lambda kv: -kv[1]))

    version = "mentor-ranker-" + datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
    report = {
        "version": version,
        "model": best_name,
        "trained_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "sklearn_version": sklearn.__version__,
        "features": FEATURE_NAMES,
        "rows": {"train": int(len(train_idx)), "test": int(len(test_idx)),
                 "positive_rate": round(float(y.mean()), 4)},
        "cross_validation": cv_results,
        "test": {"model": test_model, "weighted_rule_baseline": test_baseline},
        "permutation_importance_auc": importances,
    }

    model_dir.mkdir(parents=True, exist_ok=True)
    joblib.dump({"model": model, "version": version, "features": FEATURE_NAMES}, model_dir / "mentor_ranker.joblib")
    (model_dir / "mentor_ranker_metrics.json").write_text(json.dumps(report, indent=2), encoding="utf-8")

    if verbose:
        print(json.dumps({k: report[k] for k in ("version", "model", "cross_validation", "test")}, indent=2))
        print("Top features:", list(importances)[:4])
    return report


if __name__ == "__main__":
    train()
