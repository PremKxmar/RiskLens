"""Evaluation metrics.

Accuracy is reported because people expect it, but it is the least useful
number here and it is never used to choose a model. For a screening tool the
questions that matter are: how well does the score rank patients (ROC AUC), do
the probabilities mean what they say (Brier score, calibration curve), and at
the threshold we actually ship, how many sick patients do we miss (sensitivity)
and how many healthy ones do we alarm (specificity)?
"""

from __future__ import annotations

import numpy as np
from sklearn.metrics import (
    average_precision_score,
    brier_score_loss,
    confusion_matrix,
    roc_auc_score,
    roc_curve,
)


def threshold_for_recall(y_true, y_score, target_recall: float) -> float:
    """Highest threshold that still achieves ``target_recall`` sensitivity.

    Picking the *highest* such threshold means we buy the required sensitivity
    at the lowest possible cost in false positives. If no threshold reaches the
    target - possible when the model is weak - this falls back to the threshold
    maximising Youden's J, and the caller reports the achieved recall so the
    shortfall is visible rather than silent.
    """
    y_true = np.asarray(y_true)
    y_score = np.asarray(y_score)

    fpr, tpr, thresholds = roc_curve(y_true, y_score)
    eligible = tpr >= target_recall
    if eligible.any():
        # thresholds is descending; among eligible points take the largest.
        return float(np.max(thresholds[eligible][np.isfinite(thresholds[eligible])]))

    youden = tpr - fpr
    return float(thresholds[int(np.argmax(youden))])


def threshold_youden(y_true, y_score) -> float:
    """Threshold maximising Youden's J (sensitivity + specificity - 1).

    This is the balance point: the operating point that would be chosen if a
    missed case and a false alarm carried the same cost. RiskLens does not ship
    it - screening deliberately weights sensitivity higher - but it is reported
    alongside the shipping threshold so the model's capability can be read
    separately from the policy choice layered on top of it.

    Without this, a low specificity is ambiguous: it could mean the model cannot
    separate the classes, or it could mean the threshold was deliberately set to
    catch nearly every case. Those are very different findings.
    """
    fpr, tpr, thresholds = roc_curve(np.asarray(y_true), np.asarray(y_score))
    finite = np.isfinite(thresholds)
    j = (tpr - fpr)[finite]
    return float(thresholds[finite][int(np.argmax(j))])


def operating_point(y_true, y_score, threshold: float) -> dict:
    """Confusion-matrix-derived metrics at a specific decision threshold."""
    y_true = np.asarray(y_true)
    y_pred = (np.asarray(y_score) >= threshold).astype(int)

    tn, fp, fn, tp = confusion_matrix(y_true, y_pred, labels=[0, 1]).ravel()

    def _safe(numerator: float, denominator: float) -> float:
        return float(numerator / denominator) if denominator else 0.0

    return {
        "threshold": float(threshold),
        "accuracy": _safe(tp + tn, tp + tn + fp + fn),
        "sensitivity": _safe(tp, tp + fn),
        "specificity": _safe(tn, tn + fp),
        "precision": _safe(tp, tp + fp),
        "npv": _safe(tn, tn + fn),
        "f1": _safe(2 * tp, 2 * tp + fp + fn),
        "confusion_matrix": {
            "true_negative": int(tn),
            "false_positive": int(fp),
            "false_negative": int(fn),
            "true_positive": int(tp),
        },
    }


def calibration_bins(y_true, y_score, n_bins: int = 10) -> list[dict]:
    """Reliability-diagram points, ready to plot in the frontend.

    Empty bins are omitted rather than reported as zero, which would draw a
    misleading line through regions where the model made no predictions.
    """
    y_true = np.asarray(y_true, dtype=float)
    y_score = np.asarray(y_score, dtype=float)

    edges = np.linspace(0.0, 1.0, n_bins + 1)
    indices = np.clip(np.digitize(y_score, edges[1:-1], right=False), 0, n_bins - 1)

    bins = []
    for b in range(n_bins):
        mask = indices == b
        count = int(mask.sum())
        if count == 0:
            continue
        bins.append(
            {
                "bin_lower": float(edges[b]),
                "bin_upper": float(edges[b + 1]),
                "mean_predicted": float(y_score[mask].mean()),
                "observed_rate": float(y_true[mask].mean()),
                "count": count,
            }
        )
    return bins


def roc_points(y_true, y_score, max_points: int = 100) -> list[dict]:
    """ROC curve thinned to at most ``max_points`` for plotting."""
    fpr, tpr, _ = roc_curve(np.asarray(y_true), np.asarray(y_score))
    if len(fpr) > max_points:
        idx = np.linspace(0, len(fpr) - 1, max_points).astype(int)
        fpr, tpr = fpr[idx], tpr[idx]
    return [{"fpr": float(a), "tpr": float(b)} for a, b in zip(fpr, tpr)]


def full_report(y_true, y_score, threshold: float) -> dict:
    """Everything we record about a model on one dataset split."""
    y_true = np.asarray(y_true)
    y_score = np.asarray(y_score)

    return {
        "n_samples": int(len(y_true)),
        "n_positive": int(y_true.sum()),
        "prevalence": float(y_true.mean()),
        "roc_auc": float(roc_auc_score(y_true, y_score)),
        "average_precision": float(average_precision_score(y_true, y_score)),
        "brier_score": float(brier_score_loss(y_true, y_score)),
        # The operating point RiskLens actually ships, tuned for sensitivity.
        "operating_point": operating_point(y_true, y_score, threshold),
        # The same model judged at its balance point. Reported for contrast, so
        # a reader can tell how much of the specificity cost is the model and
        # how much is the screening policy. See `threshold_youden`.
        "balanced_operating_point": operating_point(
            y_true, y_score, threshold_youden(y_true, y_score)
        ),
        "calibration": calibration_bins(y_true, y_score),
        "roc_curve": roc_points(y_true, y_score),
    }
