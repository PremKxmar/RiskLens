"""Paths and tunable constants.

Every path is resolved relative to the repository root so the package behaves
identically whether it is run from the repo, from an installed wheel, or from
inside the Docker image (where ``RISKLENS_ROOT`` is set explicitly).
"""

from __future__ import annotations

import os
from pathlib import Path

# src/risklens/config.py -> src/risklens -> src -> repo root
_DEFAULT_ROOT = Path(__file__).resolve().parents[2]

ROOT = Path(os.environ.get("RISKLENS_ROOT", _DEFAULT_ROOT))
DATA_DIR = ROOT / "data"
RAW_DATA_DIR = DATA_DIR / "raw"
PROCESSED_DATA_DIR = DATA_DIR / "processed"
MODELS_DIR = Path(os.environ.get("RISKLENS_MODELS_DIR", ROOT / "models"))
DOCS_DIR = ROOT / "docs"

#: Seed used for every split, shuffle and stochastic estimator in the project.
RANDOM_SEED = 42

#: Fraction of each dataset held out and never seen during model selection,
#: hyper-parameter search, or probability calibration.
TEST_SIZE = 0.2

#: Number of stratified folds used for cross-validated model selection.
CV_FOLDS = 5

#: Screening tools are tuned to miss as few positives as possible. The operating
#: threshold is chosen as the highest threshold that still achieves at least this
#: recall on cross-validated predictions; the resulting specificity is reported
#: honestly in the model card rather than hidden.
TARGET_RECALL = 0.85

#: Probability cut-points for the three-band risk display. The "elevated" band
#: starts at the model's tuned operating threshold, so these are stored per
#: model at training time; this is only the fallback when a model predates the
#: threshold-tuning step.
FALLBACK_BANDS = {"low": 0.33, "elevated": 0.66}


def ensure_dirs() -> None:
    """Create the directories the pipeline writes into."""
    for path in (RAW_DATA_DIR, PROCESSED_DATA_DIR, MODELS_DIR):
        path.mkdir(parents=True, exist_ok=True)
