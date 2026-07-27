"""Tests for dataset loading and cleaning.

These guard the corrections that distinguish this project from the tutorial it
started as: sentinel zeros become NaN, the UCI heart codes are re-encoded
consistently with the feature registry, and Parkinson's rows carry a speaker id.
"""

from __future__ import annotations

import numpy as np
import pytest

from risklens.data.loaders import load, load_diabetes, load_heart, load_parkinsons
from risklens.features import feature_names, zero_missing_columns


@pytest.mark.parametrize("condition", ["diabetes", "heart", "parkinsons"])
def test_columns_match_feature_registry_exactly(condition):
    """Column order is load-bearing: the fitted scaler is positional."""
    X, y, _ = load(condition)
    assert list(X.columns) == feature_names(condition)
    assert len(X) == len(y)
    assert set(y.unique()) <= {0, 1}


@pytest.mark.parametrize("condition", ["diabetes", "heart", "parkinsons"])
def test_both_classes_present(condition):
    _, y, _ = load(condition)
    assert y.nunique() == 2, "a single-class dataset would make ROC AUC undefined"


def test_diabetes_sentinel_zeros_become_nan():
    X, _, _ = load_diabetes()
    for column in zero_missing_columns("diabetes"):
        assert not (X[column] == 0).any(), (
            f"{column} still contains sentinel zeros; the model would learn to read "
            f"'not measured' as a clinical value"
        )
    # Insulin is the worst offender in this dataset - roughly half the column.
    assert X["Insulin"].isna().mean() > 0.4


def test_diabetes_pregnancies_zero_is_preserved():
    """Zero pregnancies is a real value, not a missing one."""
    X, _, _ = load_diabetes()
    assert (X["Pregnancies"] == 0).any()


def test_diabetes_shape():
    X, y, groups = load_diabetes()
    assert X.shape == (768, 8)
    assert groups is None
    assert 0.3 < y.mean() < 0.4


def test_heart_reencoding_lands_in_registry_ranges():
    X, y, _ = load_heart()
    assert X.shape == (303, 13)
    assert set(X["cp"].dropna().unique()) <= {0, 1, 2, 3}
    assert set(X["slope"].dropna().unique()) <= {0, 1, 2}
    assert set(X["thal"].dropna().unique()) <= {0, 1, 2}
    assert set(y.unique()) == {0, 1}


def test_heart_target_is_binarised_from_vessel_count():
    """The source `num` column counts affected vessels 0-4, not a 0/1 label."""
    _, y, _ = load_heart()
    assert 0.4 < y.mean() < 0.5


def test_heart_missing_markers_preserved_as_nan():
    """The six `?` entries must survive as NaN for the pipeline to impute."""
    X, _, _ = load_heart()
    assert X[["ca", "thal"]].isna().any().any()
    assert int(X.isna().sum().sum()) == 6


def test_parkinsons_groups_identify_speakers():
    X, y, groups = load_parkinsons()
    assert X.shape == (195, 22)
    assert groups is not None
    # ~6 recordings each from ~32 people - not 195 independent subjects.
    assert 25 < groups.nunique() < 40
    assert len(groups) == len(X)


def test_parkinsons_each_speaker_has_one_label():
    """Assumed by subject-level stratification in the training code."""
    _, y, groups = load_parkinsons()
    per_speaker = y.groupby(groups).nunique()
    assert (per_speaker == 1).all()


def test_parkinsons_feature_scale_spans_orders_of_magnitude():
    """Justifies StandardScaler being mandatory rather than optional."""
    X, _, _ = load_parkinsons()
    ranges = X.max() - X.min()
    assert ranges.max() / ranges.min() > 1e4


def test_missing_dataset_gives_actionable_error(tmp_path):
    with pytest.raises(FileNotFoundError, match="download"):
        load_diabetes(raw_dir=tmp_path)


def test_no_infinite_values():
    for condition in ("diabetes", "heart", "parkinsons"):
        X, _, _ = load(condition)
        assert not np.isinf(X.to_numpy(dtype=float)).any()
