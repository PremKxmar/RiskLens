"""Tests for the training machinery and the shipped artifacts.

The heavy end-to-end training run is exercised once against the smallest
dataset; the rest assert properties of the artifacts that are already on disk,
which is what actually gets served.
"""

from __future__ import annotations

import json

import numpy as np
import pandas as pd
import pytest

from risklens.config import MODELS_DIR, TARGET_RECALL
from risklens.data.loaders import load_parkinsons
from risklens.modeling import evaluate
from risklens.modeling.explain import explain
from risklens.modeling.train import _subject_folds, train_condition
from risklens.registry import Registry
from tests.conftest import requires_models

CONDITIONS = ["diabetes", "heart", "parkinsons"]


class TestThresholdSelection:
    def test_picks_a_threshold_meeting_target_recall(self):
        y = np.array([0] * 50 + [1] * 50)
        scores = np.concatenate([np.linspace(0, 0.6, 50), np.linspace(0.4, 1.0, 50)])
        threshold = evaluate.threshold_for_recall(y, scores, 0.9)
        assert evaluate.operating_point(y, scores, threshold)["sensitivity"] >= 0.9

    def test_falls_back_to_youden_when_target_unreachable(self):
        """A useless model cannot hit any recall target without flagging everyone."""
        rng = np.random.default_rng(0)
        y = rng.integers(0, 2, 200)
        scores = rng.random(200)
        threshold = evaluate.threshold_for_recall(y, scores, 0.99)
        assert np.isfinite(threshold)

    def test_operating_point_arithmetic(self):
        y = np.array([0, 0, 1, 1])
        scores = np.array([0.1, 0.9, 0.4, 0.8])
        op = evaluate.operating_point(y, scores, 0.5)
        assert op["confusion_matrix"] == {
            "true_negative": 1,
            "false_positive": 1,
            "false_negative": 1,
            "true_positive": 1,
        }
        assert op["sensitivity"] == 0.5
        assert op["specificity"] == 0.5


class TestCalibrationBins:
    def test_empty_bins_are_omitted(self):
        y = np.array([0, 1, 0, 1])
        scores = np.array([0.01, 0.02, 0.98, 0.99])
        bins = evaluate.calibration_bins(y, scores, n_bins=10)
        assert len(bins) == 2
        assert all(b["count"] > 0 for b in bins)

    def test_counts_sum_to_sample_size(self):
        rng = np.random.default_rng(1)
        scores = rng.random(500)
        y = (rng.random(500) < scores).astype(int)
        bins = evaluate.calibration_bins(y, scores, n_bins=10)
        assert sum(b["count"] for b in bins) == 500


class TestSubjectFolds:
    def test_no_speaker_appears_on_both_sides(self):
        _, y, groups = load_parkinsons()
        for train_idx, test_idx in _subject_folds(y, groups, 5):
            assert not set(groups.iloc[train_idx]) & set(groups.iloc[test_idx])

    def test_every_fold_contains_both_classes(self):
        """The failure that a naive StratifiedGroupKFold produces on this data."""
        _, y, groups = load_parkinsons()
        for _, test_idx in _subject_folds(y, groups, 5):
            assert y.iloc[test_idx].nunique() == 2, (
                "a fold with one class makes ROC AUC undefined and specificity zero"
            )

    def test_every_row_is_tested_exactly_once(self):
        _, y, groups = load_parkinsons()
        tested = np.concatenate([test for _, test in _subject_folds(y, groups, 5)])
        assert sorted(tested) == list(range(len(y)))


@requires_models
class TestShippedArtifacts:
    @pytest.mark.parametrize("condition", CONDITIONS)
    def test_metrics_json_accompanies_each_model(self, condition):
        assert (MODELS_DIR / f"{condition}.joblib").exists()
        assert (MODELS_DIR / f"{condition}.metrics.json").exists()

    @pytest.mark.parametrize("condition", CONDITIONS)
    def test_model_beats_chance_by_a_clear_margin(self, condition):
        metrics = json.loads((MODELS_DIR / f"{condition}.metrics.json").read_text(encoding="utf-8"))
        assert metrics["evaluation"]["roc_auc"] > 0.70, (
            f"{condition} ROC AUC regressed to {metrics['evaluation']['roc_auc']:.3f}"
        )

    @pytest.mark.parametrize("condition", CONDITIONS)
    def test_calibration_beats_predicting_the_base_rate(self, condition):
        """A Brier score worse than the prevalence baseline means uncalibrated output."""
        metrics = json.loads((MODELS_DIR / f"{condition}.metrics.json").read_text(encoding="utf-8"))
        evaluation = metrics["evaluation"]
        prevalence = evaluation["prevalence"]
        baseline_brier = prevalence * (1 - prevalence)
        assert evaluation["brier_score"] < baseline_brier

    @pytest.mark.parametrize("condition", CONDITIONS)
    def test_threshold_delivers_the_sensitivity_it_was_tuned_for(self, condition):
        metrics = json.loads((MODELS_DIR / f"{condition}.metrics.json").read_text(encoding="utf-8"))
        cv_sensitivity = metrics["cross_validation"]["operating_point"]["sensitivity"]
        assert cv_sensitivity >= TARGET_RECALL - 0.02

    def test_parkinsons_records_the_speaker_leakage_gap(self):
        metrics = json.loads((MODELS_DIR / "parkinsons.metrics.json").read_text(encoding="utf-8"))
        leak = metrics["leakage_check"]
        assert leak is not None
        assert leak["ungrouped_cv_roc_auc"] > leak["grouped_cv_roc_auc"], (
            "if grouping stopped mattering, the dataset or the split changed"
        )

    def test_leakage_is_measured_for_more_than_one_model_family(self):
        """The forest leaks far more than the linear model; one number would hide that."""
        metrics = json.loads((MODELS_DIR / "parkinsons.metrics.json").read_text(encoding="utf-8"))
        by_model = metrics["leakage_check"]["by_model"]
        assert len(by_model) >= 2
        assert all(p["inflation"] > 0 for p in by_model.values())
        assert by_model["random_forest"]["inflation"] > by_model["selected"]["inflation"], (
            "a high-capacity ensemble should memorise speakers more readily than an L1 linear model"
        )

    @pytest.mark.parametrize("condition", CONDITIONS)
    def test_balanced_operating_point_trades_sensitivity_for_specificity(self, condition):
        """The shipped threshold is a policy choice; the balance point shows the alternative."""
        metrics = json.loads((MODELS_DIR / f"{condition}.metrics.json").read_text(encoding="utf-8"))
        shipped = metrics["evaluation"]["operating_point"]
        balanced = metrics["evaluation"]["balanced_operating_point"]

        assert balanced["specificity"] > shipped["specificity"]
        assert balanced["sensitivity"] <= shipped["sensitivity"]
        assert balanced["threshold"] > shipped["threshold"]

    @pytest.mark.parametrize("condition", CONDITIONS)
    def test_hyperparameter_grid_was_actually_searched(self, condition):
        metrics = json.loads((MODELS_DIR / f"{condition}.metrics.json").read_text(encoding="utf-8"))
        leaderboard = metrics["leaderboard"]
        assert len(leaderboard) >= 13, "the candidate grid shrank unexpectedly"
        assert metrics["selected_model"] == max(
            leaderboard, key=lambda k: leaderboard[k]["mean_roc_auc"]
        ), "the shipped model is not the one that won cross-validation"

    @pytest.mark.parametrize("condition", CONDITIONS)
    def test_artifact_round_trips(self, condition, tmp_path):
        registry = Registry(MODELS_DIR)
        model = registry.get(condition)
        assert len(model.feature_names) == model.metadata["n_features"]
        assert set(model.reference_row) == set(model.feature_names)
        assert 0 < model.threshold < 1
        assert model.bands["high_from"] > model.bands["elevated_from"]

    def test_registry_rejects_an_unsupported_artifact_format(self, tmp_path):
        import joblib

        from risklens.registry import ModelNotAvailable

        joblib.dump(
            {
                "metadata": {"artifact_format": 1},
                "model": None,
                "feature_names": [],
                "reference_row": {},
                "threshold": 0.5,
                "bands": {},
            },
            tmp_path / "diabetes.joblib",
        )
        with pytest.raises(ModelNotAvailable, match="artifact_format"):
            Registry(tmp_path).get("diabetes")

    def test_registry_reports_a_missing_model_actionably(self, tmp_path):
        from risklens.registry import ModelNotAvailable

        with pytest.raises(ModelNotAvailable, match="make train"):
            Registry(tmp_path).get("diabetes")

    def test_registry_refuses_a_pickle_from_another_sklearn_release(self, tmp_path):
        """Caught in Docker: sklearn 1.9 loaded 1.6 artifacts, then 500'd on predict."""
        import joblib

        from risklens.registry import ModelNotAvailable

        source = joblib.load(MODELS_DIR / "diabetes.joblib")
        source["metadata"] = {**source["metadata"], "sklearn_version": "0.24.2"}
        joblib.dump(source, tmp_path / "diabetes.joblib")

        with pytest.raises(ModelNotAvailable, match="0.24.2"):
            Registry(tmp_path).get("diabetes")

    def test_registry_tolerates_a_patch_version_difference(self, tmp_path):
        """Only minor releases break pickles; patch bumps must not block startup."""
        import joblib
        import sklearn

        major, minor = sklearn.__version__.split(".")[:2]
        source = joblib.load(MODELS_DIR / "diabetes.joblib")
        source["metadata"] = {**source["metadata"], "sklearn_version": f"{major}.{minor}.99"}
        joblib.dump(source, tmp_path / "diabetes.joblib")

        assert Registry(tmp_path).get("diabetes").threshold > 0


@requires_models
class TestExplanations:
    def test_contributions_cover_every_feature(self, loaded_diabetes, diabetes_payload):
        contributions = loaded_diabetes.explain({k: float(v) for k, v in diabetes_payload.items()})
        assert {c.feature for c in contributions} == set(loaded_diabetes.feature_names)

    def test_reference_patient_explains_to_near_zero(self, loaded_diabetes):
        """Occluding a feature already at its reference value must change nothing."""
        contributions = loaded_diabetes.explain(loaded_diabetes.reference_row)
        assert all(abs(c.delta) < 1e-9 for c in contributions)
        assert all(c.direction == "neutral" for c in contributions)

    def test_direction_matches_delta_sign(self, loaded_diabetes, diabetes_payload):
        for c in loaded_diabetes.explain({k: float(v) for k, v in diabetes_payload.items()}):
            if c.direction == "increases":
                assert c.delta > 0
            elif c.direction == "decreases":
                assert c.delta < 0

    def test_raises_on_multi_row_input(self, loaded_diabetes, diabetes_payload):
        frame = pd.concat([loaded_diabetes.frame(diabetes_payload)] * 2, ignore_index=True)
        with pytest.raises(ValueError, match="one patient at a time"):
            explain(loaded_diabetes.model, frame, loaded_diabetes.reference_row)

    def test_missing_feature_is_reported_by_name(self, loaded_diabetes, diabetes_payload):
        partial = {k: v for k, v in diabetes_payload.items() if k != "BMI"}
        with pytest.raises(ValueError, match="BMI"):
            loaded_diabetes.frame(partial)


@pytest.mark.slow
def test_training_run_is_reproducible(tmp_path):
    """Two runs from the same seed and data must agree to floating-point tolerance.

    Not bit-exact equality: the forest candidates run with ``n_jobs=-1``, and
    summing per-tree votes in whatever order the threads finish changes the last
    ulp of the result. That moves a threshold by ~1e-16, which is meaningless
    numerically but breaks ``==``. Everything that determines behaviour - which
    model wins, and the metrics to nine decimal places - is stable.
    """
    first = train_condition("heart", models_dir=tmp_path / "a", verbose=False)
    second = train_condition("heart", models_dir=tmp_path / "b", verbose=False)
    assert first["selected_model"] == second["selected_model"]
    assert first["threshold"] == pytest.approx(second["threshold"], abs=1e-9)
    assert first["evaluation"]["roc_auc"] == pytest.approx(
        second["evaluation"]["roc_auc"], abs=1e-9
    )
