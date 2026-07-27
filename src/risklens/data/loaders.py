"""Dataset loading and cleaning.

Each loader returns ``(X, y, groups)``:

* ``X`` - a DataFrame whose columns are exactly ``features.feature_names(key)``,
  in that order, with "not measured" represented as ``NaN`` rather than as a
  sentinel value.
* ``y`` - an integer Series of 0/1 labels.
* ``groups`` - an optional Series identifying which rows came from the same
  person, used for grouped cross-validation. ``None`` when every row is an
  independent subject.

Cleaning happens here and nowhere else. Imputation deliberately does *not*
happen here - it belongs inside the sklearn Pipeline so that the imputer is
fitted on training folds only and never leaks test-set statistics.
"""

from __future__ import annotations

from pathlib import Path
from typing import Optional

import numpy as np
import pandas as pd

from ..config import RAW_DATA_DIR
from ..features import feature_names, zero_missing_columns

Dataset = tuple[pd.DataFrame, pd.Series, Optional[pd.Series]]


def _require(path: Path) -> Path:
    if not path.exists():
        raise FileNotFoundError(
            f"Missing dataset: {path}\n"
            f"Run `python -m risklens.data.download` (or `make data`) to fetch it."
        )
    return path


def load_diabetes(raw_dir: Path = RAW_DATA_DIR) -> Dataset:
    """Pima Indians Diabetes Database.

    The one substantive cleaning step: this dataset encodes an unrecorded
    measurement as 0. A patient with a diastolic blood pressure of 0 mm Hg is
    not hypotensive, they are unmeasured. Treating those zeros as real values -
    which the widely copied tutorial version of this project does - trains the
    model to read "no measurement taken" as a risk signal, and inflates test
    accuracy because the missingness pattern correlates with the outcome.
    """
    df = pd.read_csv(_require(raw_dir / "pima_diabetes.csv"))

    cols = feature_names("diabetes")
    missing = set(cols + ["Outcome"]) - set(df.columns)
    if missing:
        raise ValueError(f"pima_diabetes.csv is missing columns: {sorted(missing)}")

    X = df[cols].astype(float).copy()
    for col in zero_missing_columns("diabetes"):
        X.loc[X[col] == 0, col] = np.nan

    y = df["Outcome"].astype(int)
    return X, y, None


def load_heart(raw_dir: Path = RAW_DATA_DIR) -> Dataset:
    """UCI Heart Disease, Cleveland subset.

    This loads the *authoritative* ``processed.cleveland.data`` file straight
    from the UCI repository rather than one of the many re-uploaded CSVs whose
    provenance and encoding cannot be checked. That means doing the re-encoding
    here, explicitly:

    * ``cp``, ``slope`` are 1-indexed in the source; shifted to 0-indexed.
    * ``thal`` uses the codes 3/6/7 (normal / fixed defect / reversible defect);
      mapped to 0/1/2.
    * ``num``, the target, counts affected vessels 0-4. The standard binary task
      is "any disease", so it is collapsed to ``num > 0``.
    * ``ca`` and ``thal`` contain six ``?`` entries, converted to NaN.
    """
    path = _require(raw_dir / "heart_cleveland.csv")
    source_columns = [
        "age",
        "sex",
        "cp",
        "trestbps",
        "chol",
        "fbs",
        "restecg",
        "thalach",
        "exang",
        "oldpeak",
        "slope",
        "ca",
        "thal",
        "num",
    ]
    df = pd.read_csv(path, header=None, names=source_columns, na_values="?")

    X = df[feature_names("heart")].astype(float).copy()
    X["cp"] = X["cp"] - 1.0  # 1..4 -> 0..3
    X["slope"] = X["slope"] - 1.0  # 1..3 -> 0..2
    X["thal"] = X["thal"].map({3.0: 0.0, 6.0: 1.0, 7.0: 2.0})  # NaN stays NaN

    y = (df["num"] > 0).astype(int)
    return X, y, None


def load_parkinsons(raw_dir: Path = RAW_DATA_DIR) -> Dataset:
    """Oxford Parkinson's Disease Detection Dataset.

    The 195 rows are not 195 people. They are roughly six sustained-vowel
    recordings from each of 31 people, and the subject is encoded in the ``name``
    column as ``phon_R01_S01_1`` -> subject ``S01``.

    That matters enormously. A random row-wise split puts recordings of the same
    voice in both train and test, so the model can win by recognising the
    speaker rather than the pathology. This loader extracts the subject id and
    returns it as ``groups`` so the training code can evaluate both ways and
    report the difference honestly.
    """
    df = pd.read_csv(_require(raw_dir / "parkinsons.csv"))

    cols = feature_names("parkinsons")
    missing = set(cols + ["status", "name"]) - set(df.columns)
    if missing:
        raise ValueError(f"parkinsons.csv is missing columns: {sorted(missing)}")

    X = df[cols].astype(float).copy()
    y = df["status"].astype(int)

    # "phon_R01_S01_1" -> "S01". Fall back to the full name if the pattern
    # ever changes, which degrades to a row-wise split rather than crashing.
    groups = df["name"].str.extract(r"_(S\d+)_", expand=False).fillna(df["name"])
    groups.name = "subject"

    return X, y, groups


LOADERS = {
    "diabetes": load_diabetes,
    "heart": load_heart,
    "parkinsons": load_parkinsons,
}


def load(condition: str, raw_dir: Path = RAW_DATA_DIR) -> Dataset:
    try:
        loader = LOADERS[condition]
    except KeyError:
        raise KeyError(f"Unknown condition {condition!r}. Known: {sorted(LOADERS)}") from None
    return loader(raw_dir)
