"""Reproducible training entry point.

Run ``python -m risklens.modeling.train`` (or ``make train``) to rebuild every
model from the raw CSVs. The run is deterministic: same seed, same data, same
artifacts.

The procedure for each condition is:

1. Hold out a stratified 20% test split and do not touch it again until step 6.
2. Cross-validate five candidate pipelines on the remaining 80% and pick the
   best by mean ROC AUC.
3. Wrap the winner in probability calibration, so a reported 0.7 actually
   corresponds to roughly a 70% event rate.
4. Choose the shipping decision threshold from cross-validated predictions on
   the training split - never from the test split, which would make the
   reported operating point optimistic.
5. Refit the calibrated pipeline on the full training split.
6. Score once on the held-out test split. That number is what the model card
   reports.

Parkinson's follows a different protocol, because its data cannot support the
one above. Its 195 rows are ~6 recordings each from 32 speakers, only 8 of whom
are healthy controls, so a single speaker-grouped holdout would estimate
specificity from roughly ten recordings by two people. Instead every split is
grouped by speaker (see ``_subject_folds``) and the reported figures are pooled
out-of-fold predictions across the whole dataset. ``train_condition`` records
which protocol it used in ``metadata["evaluation_protocol"]``, and the model
card states the tradeoff rather than burying it.
"""

from __future__ import annotations

import argparse
import json
import platform
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.calibration import CalibratedClassifierCV
from sklearn.model_selection import (
    StratifiedKFold,
    cross_val_predict,
    cross_val_score,
)

from .. import __version__
from ..conditions import all_conditions, get_condition
from ..config import (
    CV_FOLDS,
    MODELS_DIR,
    RANDOM_SEED,
    TARGET_RECALL,
    TEST_SIZE,
    ensure_dirs,
)
from ..data.loaders import load
from ..features import features_for
from . import evaluate
from .pipelines import candidates

ARTIFACT_FORMAT = 2


# ---------------------------------------------------------------------------
# splitting
# ---------------------------------------------------------------------------


def _subject_folds(y: pd.Series, groups: pd.Series, n_splits: int) -> list[tuple]:
    """Cross-validation folds that split *subjects*, stratified by subject label.

    This is the single most consequential function in the training code for the
    Parkinson's model. Its 195 rows are ~6 recordings each from 32 speakers.
    Split those rows at random and the model can identify the speaker from their
    voice and look up the answer - reported accuracy near 95%, real-world
    accuracy far lower.

    scikit-learn's ``StratifiedGroupKFold`` is the obvious tool, but it
    stratifies on *row* labels under a group constraint, and with only 8 control
    speakers against 24 patients it happily produces folds containing no
    controls at all. That yields an undefined ROC AUC and a specificity of zero,
    which looks like a modelling failure but is really a splitting failure.

    Since every speaker here has a single constant label, the correct unit of
    stratification is the speaker. This builds folds by stratifying the 32
    speakers directly, guaranteeing controls land in every fold.
    """
    subjects = pd.Index(groups.unique())
    subject_label = np.array([int(y[groups == s].max()) for s in subjects])

    n_neg = int((subject_label == 0).sum())
    n_splits = min(n_splits, n_neg)
    if n_splits < 2:
        raise ValueError(f"Only {n_neg} negative subject(s); cannot build grouped folds.")

    positions = np.arange(len(groups))
    inner = StratifiedKFold(n_splits=n_splits, shuffle=True, random_state=RANDOM_SEED)

    folds = []
    for _, test_subject_idx in inner.split(subjects.to_numpy(), subject_label):
        test_subjects = set(subjects[test_subject_idx])
        held_out = groups.isin(test_subjects).to_numpy()
        folds.append((positions[~held_out], positions[held_out]))
    return folds


def _make_cv(y, groups: Optional[pd.Series], n_splits: int):
    """Group-aware folds when the dataset has repeated measures, plain CV otherwise."""
    if groups is None:
        return StratifiedKFold(n_splits=n_splits, shuffle=True, random_state=RANDOM_SEED)
    return _subject_folds(y, groups, n_splits)


def _holdout_split(X, y, groups):
    """Stratified train/test split for datasets of independent subjects.

    Implemented as "take the first fold of a K-fold as the test set", with K
    chosen to give the configured test fraction.
    """
    n_splits = max(2, int(round(1 / TEST_SIZE)))
    cv = StratifiedKFold(n_splits=n_splits, shuffle=True, random_state=RANDOM_SEED)
    return next(iter(cv.split(X, y)))


# ---------------------------------------------------------------------------
# reference row, used as the neutral baseline for explanations
# ---------------------------------------------------------------------------


def _reference_row(X: pd.DataFrame, condition_key: str) -> dict[str, float]:
    """A 'typical patient' vector: median for continuous, mode for categorical."""
    reference: dict[str, float] = {}
    for feature in features_for(condition_key):
        column = X[feature.name].dropna()
        if column.empty:
            reference[feature.name] = float(feature.typical)
        elif feature.kind in ("categorical", "binary"):
            reference[feature.name] = float(column.mode().iloc[0])
        else:
            reference[feature.name] = float(column.median())
    return reference


def _pick_examples(
    model,
    X: pd.DataFrame,
    y: pd.Series,
    threshold: float,
    reference: dict[str, float],
) -> list[dict]:
    """Real records from the dataset, chosen to span the risk range.

    The demo UI needs plausible inputs to load. Inventing them would be easy for
    the eight-field diabetes form and impossible for the 22-dimension voice
    vector, where hand-written numbers would sit far outside the manifold the
    model was fitted on and produce nonsense. So the examples are genuine rows.

    Four are selected: the lowest-scoring true negative, the highest-scoring
    true positive, and the two records closest to the decision threshold from
    either side - the borderline cases are the interesting ones to demonstrate,
    because they are where a screening tool's threshold actually matters.

    Everything below works on the *reference-filled* matrix, never the raw one.
    NaN is not representable in JSON and the API requires a complete vector, so
    an unmeasured cell has to fall back to the population reference before it
    can be shipped as an example. Scoring the raw row instead would break the
    examples in two ways: the quoted probability would not be the one a client
    replaying the vector gets back, and - worse - a row picked as "just above
    the threshold" on its raw score can land below the threshold once filled,
    producing an example whose label contradicts its own result.
    """
    was_missing = X.isna()
    X = X.fillna(pd.Series(reference))
    proba = model.predict_proba(X)[:, 1]
    y_arr = y.to_numpy()

    picks: list[tuple[str, int]] = []
    negatives = np.flatnonzero(y_arr == 0)
    positives = np.flatnonzero(y_arr == 1)

    if len(negatives):
        picks.append(("Clear negative", int(negatives[np.argmin(proba[negatives])])))
    if len(positives):
        picks.append(("Clear positive", int(positives[np.argmax(proba[positives])])))

    distance = np.abs(proba - threshold)
    below = np.flatnonzero(proba < threshold)
    above = np.flatnonzero(proba >= threshold)
    if len(below):
        picks.append(("Borderline, scored below threshold", int(below[np.argmin(distance[below])])))
    if len(above):
        picks.append(("Borderline, scored above threshold", int(above[np.argmin(distance[above])])))

    chosen: list[tuple[str, int]] = []
    seen: set[int] = set()
    for label, idx in picks:
        if idx not in seen:
            seen.add(idx)
            chosen.append((label, idx))
    if not chosen:
        return []

    return [
        {
            "label": label,
            "actual_outcome": int(y_arr[idx]),
            "model_probability": float(proba[idx]),
            "values": {col: float(X.iloc[idx][col]) for col in X.columns},
            # Which cells were absent in the source record and are therefore
            # showing a population reference value rather than a measurement.
            "imputed_features": list(X.columns[was_missing.iloc[idx].to_numpy()]),
        }
        for label, idx in chosen
    ]


# ---------------------------------------------------------------------------
# training
# ---------------------------------------------------------------------------


def select_model(X, y, groups, verbose: bool = True) -> tuple[str, dict[str, dict]]:
    """Cross-validate every candidate and return the best name plus all scores."""
    cv = _make_cv(y, groups, CV_FOLDS)
    leaderboard: dict[str, dict] = {}

    for name, pipeline in candidates(n_features=X.shape[1]).items():
        scores = cross_val_score(
            pipeline,
            X,
            y,
            cv=cv,
            scoring="roc_auc",
            n_jobs=1,
            error_score="raise",
        )
        leaderboard[name] = {
            "mean_roc_auc": float(scores.mean()),
            "std_roc_auc": float(scores.std()),
            "fold_scores": [float(s) for s in scores],
        }
        if verbose:
            print(f"    {name:<24} ROC AUC {scores.mean():.3f} +/- {scores.std():.3f}")

    best = max(leaderboard, key=lambda k: leaderboard[k]["mean_roc_auc"])
    return best, leaderboard


def build_calibrated(pipeline, n_train: int):
    """Wrap a pipeline in probability calibration.

    Isotonic regression is more flexible but needs data to avoid overfitting the
    calibration curve; below a few hundred training rows the sigmoid (Platt)
    method is the safer choice. Both are fitted by internal cross-validation, so
    the calibrator never sees the same rows the base model was fitted on.

    Note for the Parkinson's model: this internal CV is not speaker-grouped,
    because scikit-learn's calibration wrapper cannot forward group labels
    through nested cross-validation. The effect is confined to the calibration
    map; all reported metrics still come from speaker-grouped splits.
    """
    method = "isotonic" if n_train >= 500 else "sigmoid"
    inner_cv = StratifiedKFold(n_splits=CV_FOLDS, shuffle=True, random_state=RANDOM_SEED)
    return CalibratedClassifierCV(pipeline, method=method, cv=inner_cv), method


def train_condition(key: str, models_dir: Path = MODELS_DIR, verbose: bool = True) -> dict:
    condition = get_condition(key)
    if verbose:
        print(f"\n=== {condition.name} ({key}) ===")

    X, y, groups = load(key)
    if verbose:
        grouping = f", {groups.nunique()} subjects" if groups is not None else ""
        print(f"  {len(X)} rows, {X.shape[1]} features, {y.mean():.1%} positive{grouping}")
        n_missing = int(X.isna().sum().sum())
        if n_missing:
            print(f"  {n_missing} missing cells will be median-imputed inside the pipeline")

    # Two evaluation protocols, chosen by what the data can actually support.
    #
    # Independent subjects (diabetes, heart): hold out 20%, never look at it
    # until the final score. This is the gold standard and is what we do.
    #
    # Repeated measures with few negative subjects (Parkinson's): a single
    # speaker-grouped holdout would contain one or two control speakers, making
    # specificity an estimate over ~10 recordings from 2 people. That number
    # would be meaningless. Instead we report pooled out-of-fold predictions
    # from speaker-grouped cross-validation over the whole dataset, which uses
    # every speaker as test data exactly once. The tradeoff, stated plainly in
    # the model card: the model family and threshold were chosen using the same
    # folds, so these figures carry mild selection optimism.
    grouped = groups is not None
    protocol = "pooled_grouped_cv" if grouped else "held_out_test"

    if grouped:
        X_train, y_train, groups_train = X, y, groups
        X_test = y_test = None
    else:
        train_idx, test_idx = _holdout_split(X, y, groups)
        X_train, X_test = X.iloc[train_idx], X.iloc[test_idx]
        y_train, y_test = y.iloc[train_idx], y.iloc[test_idx]
        groups_train = None

    if verbose:
        if grouped:
            print(
                f"  protocol: pooled speaker-grouped {CV_FOLDS}-fold CV over all "
                f"{len(X)} recordings (no single holdout - too few control speakers)"
            )
        else:
            print(f"  protocol: held-out test split, train {len(X_train)} / test {len(X_test)}")
        print("  cross-validating candidates:")

    best_name, leaderboard = select_model(X_train, y_train, groups_train, verbose)
    if verbose:
        print(f"  -> selected {best_name}")

    best_pipeline = candidates(n_features=X_train.shape[1])[best_name]
    calibrated, calibration_method = build_calibrated(best_pipeline, len(X_train))

    oof_proba = cross_val_predict(
        calibrated,
        X_train,
        y_train,
        cv=_make_cv(y_train, groups_train, CV_FOLDS),
        method="predict_proba",
        n_jobs=1,
    )[:, 1]
    threshold = evaluate.threshold_for_recall(y_train, oof_proba, TARGET_RECALL)
    cv_report = evaluate.full_report(y_train, oof_proba, threshold)

    if verbose:
        op = cv_report["operating_point"]
        print(
            f"  threshold {threshold:.3f} -> CV sensitivity {op['sensitivity']:.1%}, "
            f"specificity {op['specificity']:.1%}"
        )

    calibrated.fit(X_train, y_train)

    if grouped:
        # The pooled out-of-fold report *is* the headline evaluation here.
        headline = cv_report
    else:
        test_proba = calibrated.predict_proba(X_test)[:, 1]
        headline = evaluate.full_report(y_test, test_proba, threshold)

    if verbose:
        op = headline["operating_point"]
        label = "POOLED GROUPED CV" if grouped else "HELD-OUT TEST"
        print(
            f"  {label}  ROC AUC {headline['roc_auc']:.3f} | "
            f"sens {op['sensitivity']:.1%} | spec {op['specificity']:.1%} | "
            f"Brier {headline['brier_score']:.3f}"
        )

    # How much would ignoring speaker grouping have flattered us? Recorded so
    # the model card can state the number instead of just asserting the risk.
    leakage_note = None
    if grouped:
        # How much does ignoring speaker identity inflate the score? Measured for
        # the shipped model and, for contrast, for a high-capacity ensemble.
        #
        # The comparison is the point. Leakage is not a fixed property of the
        # dataset - it scales with how much capacity the model has to memorise
        # individual voices. A 500-tree forest can look up who is speaking and
        # recall their diagnosis; an L1-regularised linear model keeping a
        # handful of coefficients largely cannot. Reporting only one number
        # would make speaker leakage look like a smaller or larger problem than
        # it is depending on which model happened to win selection.
        grid = candidates(n_features=X.shape[1])
        probes = {"selected": best_pipeline}
        if best_name != "random_forest":
            probes["random_forest"] = grid["random_forest"]

        naive_cv = StratifiedKFold(n_splits=CV_FOLDS, shuffle=True, random_state=RANDOM_SEED)
        subject_cv = _subject_folds(y, groups, CV_FOLDS)

        measured = {}
        for probe_name, pipeline in probes.items():
            naive = cross_val_score(pipeline, X, y, cv=naive_cv, scoring="roc_auc", n_jobs=1).mean()
            fair = cross_val_score(
                pipeline, X, y, cv=subject_cv, scoring="roc_auc", n_jobs=1
            ).mean()
            measured[probe_name] = {
                "model": best_name if probe_name == "selected" else probe_name,
                "ungrouped_cv_roc_auc": float(naive),
                "grouped_cv_roc_auc": float(fair),
                "inflation": float(naive - fair),
            }

        leakage_note = {
            # Top-level keys describe the shipped model, kept flat for the API
            # and the frontend callout.
            **{k: v for k, v in measured["selected"].items() if k != "model"},
            "by_model": measured,
        }
        if verbose:
            for m in measured.values():
                print(
                    f"  speaker leakage ({m['model']}): ungrouped {m['ungrouped_cv_roc_auc']:.3f} "
                    f"vs grouped {m['grouped_cv_roc_auc']:.3f} (+{m['inflation']:.3f})"
                )

    bands = {
        "elevated_from": float(threshold),
        "high_from": float(threshold + (1.0 - threshold) / 2.0),
    }

    reference = _reference_row(X_train, key)
    examples = _pick_examples(calibrated, X, y, threshold, reference)

    metadata = {
        "artifact_format": ARTIFACT_FORMAT,
        "condition": key,
        "condition_name": condition.name,
        "risklens_version": __version__,
        "trained_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "python_version": platform.python_version(),
        "sklearn_version": sklearn.__version__,
        "random_seed": RANDOM_SEED,
        "n_rows": int(len(X)),
        "n_features": int(X.shape[1]),
        "n_train": int(len(X_train)),
        "n_test": int(len(X_test)) if X_test is not None else None,
        "evaluation_protocol": protocol,
        "prevalence": float(y.mean()),
        "grouped_by_subject": groups is not None,
        "n_subjects": int(groups.nunique()) if groups is not None else None,
        "selected_model": best_name,
        "calibration_method": calibration_method,
        "target_recall": TARGET_RECALL,
        "threshold": float(threshold),
        "bands": bands,
        "leaderboard": leaderboard,
        "cross_validation": cv_report,
        #: The figures quoted in the model card and README. Depending on
        #: `evaluation_protocol` this is either a held-out test split or pooled
        #: subject-grouped out-of-fold predictions.
        "evaluation": headline,
        "leakage_check": leakage_note,
    }

    artifact = {
        "metadata": metadata,
        "model": calibrated,
        "feature_names": list(X.columns),
        "reference_row": reference,
        "examples": examples,
        "threshold": float(threshold),
        "bands": bands,
    }

    models_dir.mkdir(parents=True, exist_ok=True)
    joblib.dump(artifact, models_dir / f"{key}.joblib", compress=3)
    (models_dir / f"{key}.metrics.json").write_text(
        json.dumps(metadata, indent=2) + "\n", encoding="utf-8"
    )
    if verbose:
        size_kb = (models_dir / f"{key}.joblib").stat().st_size / 1024
        print(f"  wrote {models_dir / f'{key}.joblib'} ({size_kb:.0f} KB)")

    return metadata


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Train the RiskLens screening models.")
    parser.add_argument(
        "--condition",
        action="append",
        choices=sorted(c.key for c in all_conditions()),
        help="train only this condition (repeatable); default is all",
    )
    parser.add_argument("--models-dir", type=Path, default=MODELS_DIR)
    parser.add_argument("--quiet", action="store_true")
    args = parser.parse_args(argv)

    ensure_dirs()
    keys = args.condition or [c.key for c in all_conditions()]
    verbose = not args.quiet

    np.random.seed(RANDOM_SEED)
    summaries = []
    for key in keys:
        summaries.append(train_condition(key, models_dir=args.models_dir, verbose=verbose))

    if verbose:
        print("\n" + "=" * 78)
        print(
            f"{'condition':<13}{'model':<21}{'ROC AUC':>9}{'sens':>8}"
            f"{'spec':>8}{'Brier':>8}  protocol"
        )
        print("-" * 78)
        for s in summaries:
            op = s["evaluation"]["operating_point"]
            protocol = (
                "grouped CV" if s["evaluation_protocol"] == "pooled_grouped_cv" else "test split"
            )
            print(
                f"{s['condition']:<13}{s['selected_model']:<21}"
                f"{s['evaluation']['roc_auc']:>9.3f}{op['sensitivity']:>8.1%}"
                f"{op['specificity']:>8.1%}{s['evaluation']['brier_score']:>8.3f}  {protocol}"
            )
        print("=" * 78)
    return 0


if __name__ == "__main__":
    sys.exit(main())
