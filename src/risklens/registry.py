"""Model artifact loading.

Artifacts are loaded once at process start and cached. Reloading a joblib file
on every request would add tens of milliseconds and, worse, would let a
half-written file during a retrain be picked up mid-request.
"""

from __future__ import annotations

import threading
from dataclasses import dataclass
from pathlib import Path
from typing import Optional

import joblib
import pandas as pd

from .conditions import Condition, get_condition
from .config import MODELS_DIR
from .modeling.explain import Contribution, explain

#: Artifacts written by older versions of the training code are rejected rather
#: than silently mis-read. Bump in train.py when the artifact layout changes.
SUPPORTED_ARTIFACT_FORMATS = {2}


class ModelNotAvailable(RuntimeError):
    """Raised when a condition has no usable trained artifact on disk."""


@dataclass(frozen=True)
class LoadedModel:
    condition: Condition
    model: object
    feature_names: list[str]
    reference_row: dict[str, float]
    threshold: float
    bands: dict[str, float]
    metadata: dict
    #: Real records from the source dataset spanning the risk range, used to
    #: populate the demo UI. See `modeling.train._pick_examples`.
    examples: list[dict]

    def frame(self, values: dict[str, float]) -> pd.DataFrame:
        """Turn a feature mapping into a single-row frame in training order.

        Column order matters: the fitted imputer and scaler were positioned
        against this exact ordering, and a silently reordered frame produces
        confidently wrong answers rather than an error.
        """
        missing = [name for name in self.feature_names if name not in values]
        if missing:
            raise ValueError(f"missing features: {missing}")
        return pd.DataFrame(
            [[float(values[n]) for n in self.feature_names]], columns=self.feature_names
        )

    def predict(self, values: dict[str, float]) -> float:
        return float(self.model.predict_proba(self.frame(values))[0, 1])

    def explain(self, values: dict[str, float], top_k: int | None = None) -> list[Contribution]:
        return explain(self.model, self.frame(values), self.reference_row, top_k=top_k)

    def band(self, probability: float) -> str:
        if probability >= self.bands["high_from"]:
            return "high"
        if probability >= self.bands["elevated_from"]:
            return "elevated"
        return "low"


class Registry:
    """Thread-safe cache of loaded model artifacts."""

    def __init__(self, models_dir: Path = MODELS_DIR) -> None:
        self.models_dir = Path(models_dir)
        self._cache: dict[str, LoadedModel] = {}
        self._lock = threading.Lock()

    def path_for(self, key: str) -> Path:
        return self.models_dir / f"{key}.joblib"

    def available(self) -> list[str]:
        """Condition keys that have an artifact file present."""
        return sorted(p.stem for p in self.models_dir.glob("*.joblib"))

    def get(self, key: str) -> LoadedModel:
        condition = get_condition(key)  # raises KeyError for unknown keys

        with self._lock:
            cached = self._cache.get(key)
            if cached is not None:
                return cached

            path = self.path_for(key)
            if not path.exists():
                raise ModelNotAvailable(
                    f"No trained model for {key!r} at {path}. "
                    f"Run `make train` (or `python -m risklens.modeling.train`) first."
                )

            artifact = joblib.load(path)
            fmt = artifact.get("metadata", {}).get("artifact_format")
            if fmt not in SUPPORTED_ARTIFACT_FORMATS:
                raise ModelNotAvailable(
                    f"{path} has artifact_format={fmt!r}; this build supports "
                    f"{sorted(SUPPORTED_ARTIFACT_FORMATS)}. Retrain the models."
                )

            loaded = LoadedModel(
                condition=condition,
                model=artifact["model"],
                feature_names=list(artifact["feature_names"]),
                reference_row=dict(artifact["reference_row"]),
                threshold=float(artifact["threshold"]),
                bands=dict(artifact["bands"]),
                metadata=dict(artifact["metadata"]),
                examples=list(artifact.get("examples", [])),
            )
            self._cache[key] = loaded
            return loaded

    def warm(self) -> dict[str, Optional[str]]:
        """Eagerly load everything. Returns key -> error message (None if fine)."""
        results: dict[str, Optional[str]] = {}
        for key in ("diabetes", "heart", "parkinsons"):
            try:
                self.get(key)
                results[key] = None
            except (ModelNotAvailable, KeyError) as exc:
                results[key] = str(exc)
        return results

    def clear(self) -> None:
        with self._lock:
            self._cache.clear()


_default_registry: Registry | None = None
_default_lock = threading.Lock()


def default_registry() -> Registry:
    global _default_registry
    with _default_lock:
        if _default_registry is None:
            _default_registry = Registry()
        return _default_registry
