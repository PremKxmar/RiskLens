"""Scoring service.

Sits between the HTTP layer and the model artifacts. Input validation lives
here rather than in the FastAPI route so it can be unit-tested without a client,
and so a future CLI or batch job enforces exactly the same rules.

Validation is against the clinical ranges declared in ``features.py``. The
original version of this project called ``float(x)`` on raw form strings and
fed the result straight to the model, which meant an empty field raised an
unhandled ``ValueError`` and a typo like a systolic pressure of 1300 produced a
confident, meaningless prediction. Out-of-range values are rejected with a
message naming the field and the acceptable range.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Optional

from .conditions import Condition, get_condition
from .features import features_for
from .registry import LoadedModel, Registry, default_registry

#: Wording attached to every prediction. The frontend is expected to display it.
DISCLAIMER = (
    "This is a research demonstration, not a medical device. It does not diagnose "
    "any condition and must not be used to make clinical decisions. Discuss any "
    "health concern with a qualified clinician."
)

#: How many feature contributions to return by default.
DEFAULT_TOP_K = 6


class ValidationError(ValueError):
    """Raised when submitted values do not satisfy the feature registry."""

    def __init__(self, errors: list[dict[str, Any]]) -> None:
        self.errors = errors
        summary = "; ".join(f"{e['field']}: {e['message']}" for e in errors)
        super().__init__(summary)


@dataclass(frozen=True)
class RiskBandCopy:
    band: str
    headline: str
    guidance: str


def _band_copy(condition: Condition, band: str) -> RiskBandCopy:
    """Wording for each risk band.

    Kept deliberately non-prescriptive. The tool suggests who to look at sooner,
    it does not tell anyone what treatment to give.
    """
    if band == "high":
        return RiskBandCopy(
            band="high",
            headline=condition.positive_label,
            guidance=(
                "Score is well above the screening threshold. In the intended workflow "
                "this record would be prioritised for confirmatory testing."
            ),
        )
    if band == "elevated":
        return RiskBandCopy(
            band="elevated",
            headline=condition.positive_label,
            guidance=(
                "Score is above the screening threshold but close to it. The threshold "
                "is deliberately tuned to catch cases rather than to be certain, so a "
                "flag here is a prompt to look further, not a finding."
            ),
        )
    return RiskBandCopy(
        band="low",
        headline=condition.negative_label,
        guidance=(
            "Score is below the screening threshold. Because the threshold favours "
            "sensitivity, a low score is more informative than a high one - but it is "
            "not a clearance, and symptoms should always be assessed on their own."
        ),
    )


def validate_values(condition_key: str, values: dict[str, Any]) -> dict[str, float]:
    """Check submitted values against the feature registry.

    Returns the cleaned mapping. Raises ``ValidationError`` listing every problem
    at once rather than stopping at the first, so a form can highlight all bad
    fields in a single round trip.
    """
    features = features_for(condition_key)
    errors: list[dict[str, Any]] = []
    cleaned: dict[str, float] = {}

    for feature in features:
        if feature.name not in values or values[feature.name] is None:
            errors.append(
                {
                    "field": feature.name,
                    "message": f"{feature.label} is required.",
                    "code": "missing",
                }
            )
            continue

        raw = values[feature.name]
        try:
            number = float(raw)
        except (TypeError, ValueError):
            errors.append(
                {
                    "field": feature.name,
                    "message": f"{feature.label} must be a number, got {raw!r}.",
                    "code": "not_a_number",
                }
            )
            continue

        if number != number or number in (float("inf"), float("-inf")):
            errors.append(
                {
                    "field": feature.name,
                    "message": f"{feature.label} must be a finite number.",
                    "code": "not_finite",
                }
            )
            continue

        if not (feature.minimum <= number <= feature.maximum):
            unit = f" {feature.unit}" if feature.unit else ""
            errors.append(
                {
                    "field": feature.name,
                    "message": (
                        f"{feature.label} must be between {feature.minimum:g} and "
                        f"{feature.maximum:g}{unit}, got {number:g}."
                    ),
                    "code": "out_of_range",
                    "minimum": feature.minimum,
                    "maximum": feature.maximum,
                }
            )
            continue

        if feature.choices:
            allowed = {c.value for c in feature.choices}
            if int(number) not in allowed or number != int(number):
                labels = ", ".join(f"{c.value} ({c.label})" for c in feature.choices)
                errors.append(
                    {
                        "field": feature.name,
                        "message": f"{feature.label} must be one of: {labels}.",
                        "code": "invalid_choice",
                    }
                )
                continue
            number = float(int(number))

        elif feature.kind == "integer" and number != int(number):
            errors.append(
                {
                    "field": feature.name,
                    "message": f"{feature.label} must be a whole number, got {number:g}.",
                    "code": "not_an_integer",
                }
            )
            continue

        cleaned[feature.name] = number

    unknown = sorted(set(values) - {f.name for f in features})
    if unknown:
        errors.append(
            {
                "field": ", ".join(unknown),
                "message": f"Unknown field(s) for this condition: {', '.join(unknown)}.",
                "code": "unknown_field",
            }
        )

    if errors:
        raise ValidationError(errors)
    return cleaned


class ScoringService:
    def __init__(self, registry: Optional[Registry] = None) -> None:
        self.registry = registry or default_registry()

    def model(self, condition_key: str) -> LoadedModel:
        return self.registry.get(condition_key)

    def score(
        self,
        condition_key: str,
        values: dict[str, Any],
        explain: bool = True,
        top_k: int = DEFAULT_TOP_K,
    ) -> dict:
        """Validate, predict, explain, and wrap in presentation metadata."""
        condition = get_condition(condition_key)
        cleaned = validate_values(condition_key, values)
        model = self.model(condition_key)

        probability = model.predict(cleaned)
        band = model.band(probability)
        copy = _band_copy(condition, band)

        result: dict[str, Any] = {
            "condition": condition.key,
            "condition_name": condition.name,
            "probability": round(probability, 4),
            "percent": round(probability * 100, 1),
            "band": copy.band,
            "headline": copy.headline,
            "guidance": copy.guidance,
            "flagged": bool(probability >= model.threshold),
            "threshold": round(model.threshold, 4),
            "bands": model.bands,
            "baseline_prevalence": round(model.metadata.get("prevalence", 0.0), 4),
            "model": {
                "name": model.metadata.get("selected_model"),
                "calibration": model.metadata.get("calibration_method"),
                "trained_at": model.metadata.get("trained_at"),
                "evaluation_protocol": model.metadata.get("evaluation_protocol"),
                "roc_auc": round(model.metadata["evaluation"]["roc_auc"], 3),
                "sensitivity": round(
                    model.metadata["evaluation"]["operating_point"]["sensitivity"], 3
                ),
                "specificity": round(
                    model.metadata["evaluation"]["operating_point"]["specificity"], 3
                ),
            },
            "limitations": list(condition.limitations),
            "disclaimer": DISCLAIMER,
        }

        if explain:
            contributions = model.explain(cleaned, top_k=top_k)
            labels = {f.name: f.label for f in condition.features}
            units = {f.name: f.unit for f in condition.features}
            result["contributions"] = [
                {
                    **c.to_dict(),
                    "label": labels.get(c.feature, c.feature),
                    "unit": units.get(c.feature),
                }
                for c in contributions
            ]
            result["explanation_note"] = (
                "Contributions are measured one feature at a time against a population "
                "reference patient. They show which inputs moved this score and in which "
                "direction; they are not an additive decomposition and will not sum to "
                "the probability above."
            )

        return result

    def examples(self, condition_key: str) -> list[dict]:
        """Real records from the source dataset, spanning the risk range."""
        return self.model(condition_key).examples
