"""Per-prediction feature attribution.

The method is occlusion against a reference patient: for each feature in turn,
replace the patient's value with the population reference value (median for
continuous features, mode for categorical ones) and re-score. The shift in
predicted probability is that feature's attributed contribution.

Why this rather than SHAP: exact Shapley values need 2^22 coalitions for the
Parkinson's feature set, and KernelSHAP's sampling approximation adds a heavy
dependency plus a variance budget to explain, for a model this small. Occlusion
is exact for what it claims to measure, runs in 22 forward passes, and needs
nothing beyond the fitted estimator.

The honest caveat, stated in the API response and in the UI copy: these
contributions do **not** sum to the predicted probability. They are marginal
effects measured one feature at a time, so correlated features - and
``Jitter:DDP`` is by construction three times ``MDVP:RAP`` - each get credit for
the same underlying signal. Read them as "which inputs moved this score", not as
an additive decomposition of it.
"""

from __future__ import annotations

from dataclasses import dataclass

import pandas as pd


@dataclass(frozen=True)
class Contribution:
    feature: str
    value: float
    reference_value: float
    delta: float  # signed change in probability attributable to this feature
    direction: str  # "increases" | "decreases" | "neutral"

    def to_dict(self) -> dict:
        return {
            "feature": self.feature,
            "value": self.value,
            "reference_value": self.reference_value,
            "delta": self.delta,
            "direction": self.direction,
        }


#: Deltas below this are rounding noise and are reported as neutral.
NEUTRAL_TOLERANCE = 1e-4


def explain(
    model,
    row: pd.DataFrame,
    reference_row: dict[str, float],
    top_k: int | None = None,
) -> list[Contribution]:
    """Attribute a prediction to its input features.

    Args:
        model: Any fitted estimator exposing ``predict_proba``.
        row: A single-row DataFrame with the model's training columns, in order.
        reference_row: Population baseline value per feature.
        top_k: If set, return only the ``top_k`` largest contributions by
            absolute magnitude. Ordering is by magnitude regardless.

    Returns:
        Contributions sorted by absolute effect, largest first.
    """
    if len(row) != 1:
        raise ValueError(f"explain() scores one patient at a time, got {len(row)} rows")

    baseline_proba = float(model.predict_proba(row)[0, 1])

    # Build all occluded variants at once, then score in a single batch call:
    # one predict_proba over N rows instead of N calls over one row each.
    columns = list(row.columns)
    occluded = pd.concat([row] * len(columns), ignore_index=True)
    for i, column in enumerate(columns):
        if column in reference_row:
            occluded.at[i, column] = reference_row[column]

    occluded_proba = model.predict_proba(occluded)[:, 1]

    contributions: list[Contribution] = []
    for i, column in enumerate(columns):
        delta = baseline_proba - float(occluded_proba[i])
        if abs(delta) < NEUTRAL_TOLERANCE:
            direction = "neutral"
        elif delta > 0:
            direction = "increases"
        else:
            direction = "decreases"

        contributions.append(
            Contribution(
                feature=column,
                value=float(row.iloc[0][column]),
                reference_value=float(reference_row.get(column, float("nan"))),
                delta=delta,
                direction=direction,
            )
        )

    contributions.sort(key=lambda c: abs(c.delta), reverse=True)
    return contributions[:top_k] if top_k else contributions
