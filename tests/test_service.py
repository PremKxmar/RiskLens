"""Validation and scoring behaviour."""

from __future__ import annotations

import pytest

from risklens.features import features_for
from risklens.service import ScoringService, ValidationError, validate_values
from tests.conftest import requires_models


def test_accepts_a_valid_payload(diabetes_payload):
    cleaned = validate_values("diabetes", diabetes_payload)
    assert set(cleaned) == {f.name for f in features_for("diabetes")}
    assert all(isinstance(v, float) for v in cleaned.values())


def test_missing_field_is_rejected(diabetes_payload):
    payload = dict(diabetes_payload)
    del payload["Glucose"]
    with pytest.raises(ValidationError) as exc:
        validate_values("diabetes", payload)
    assert exc.value.errors[0]["code"] == "missing"
    assert exc.value.errors[0]["field"] == "Glucose"


def test_empty_string_is_rejected_not_crashed(diabetes_payload):
    """The original app called float('') and raised an unhandled ValueError."""
    payload = dict(diabetes_payload, Glucose="")
    with pytest.raises(ValidationError) as exc:
        validate_values("diabetes", payload)
    assert exc.value.errors[0]["code"] == "not_a_number"


def test_out_of_range_value_is_rejected(diabetes_payload):
    payload = dict(diabetes_payload, BloodPressure=900)
    with pytest.raises(ValidationError) as exc:
        validate_values("diabetes", payload)
    problem = exc.value.errors[0]
    assert problem["code"] == "out_of_range"
    assert problem["minimum"] == 30
    assert problem["maximum"] == 140


def test_all_problems_reported_at_once(diabetes_payload):
    """A form should be able to highlight every bad field in one round trip."""
    payload = dict(diabetes_payload, Glucose=9999, BMI=-4, Age="abc")
    with pytest.raises(ValidationError) as exc:
        validate_values("diabetes", payload)
    assert {e["field"] for e in exc.value.errors} == {"Glucose", "BMI", "Age"}


def test_unknown_field_is_rejected(diabetes_payload):
    payload = dict(diabetes_payload, Cholesterol=200)
    with pytest.raises(ValidationError) as exc:
        validate_values("diabetes", payload)
    assert any(e["code"] == "unknown_field" for e in exc.value.errors)


def test_categorical_value_outside_choices_is_rejected():
    from tests.test_api import HEART_PAYLOAD

    payload = dict(HEART_PAYLOAD, cp=7)
    with pytest.raises(ValidationError) as exc:
        validate_values("heart", payload)
    codes = {e["code"] for e in exc.value.errors}
    assert codes & {"invalid_choice", "out_of_range"}


def test_non_integer_where_integer_required(diabetes_payload):
    payload = dict(diabetes_payload, Pregnancies=2.5)
    with pytest.raises(ValidationError) as exc:
        validate_values("diabetes", payload)
    assert exc.value.errors[0]["code"] == "not_an_integer"


def test_nan_is_rejected(diabetes_payload):
    payload = dict(diabetes_payload, Glucose=float("nan"))
    with pytest.raises(ValidationError) as exc:
        validate_values("diabetes", payload)
    assert exc.value.errors[0]["code"] == "not_finite"


def test_numeric_strings_are_accepted(diabetes_payload):
    """Form posts arrive as strings; that alone should not be an error."""
    payload = {k: str(v) for k, v in diabetes_payload.items()}
    assert validate_values("diabetes", payload) == validate_values("diabetes", diabetes_payload)


@requires_models
class TestScoring:
    def setup_method(self):
        self.service = ScoringService()

    def test_probability_is_in_range(self, diabetes_payload):
        result = self.service.score("diabetes", diabetes_payload)
        assert 0.0 <= result["probability"] <= 1.0
        assert result["percent"] == pytest.approx(result["probability"] * 100, abs=0.06)

    def test_flag_matches_threshold(self, diabetes_payload):
        result = self.service.score("diabetes", diabetes_payload)
        assert result["flagged"] == (result["probability"] >= result["threshold"])

    def test_band_is_consistent_with_bands(self, diabetes_payload):
        result = self.service.score("diabetes", diabetes_payload)
        p, bands = result["probability"], result["bands"]
        expected = (
            "high"
            if p >= bands["high_from"]
            else "elevated"
            if p >= bands["elevated_from"]
            else "low"
        )
        assert result["band"] == expected

    def test_limitations_and_disclaimer_always_travel_with_the_score(self, diabetes_payload):
        result = self.service.score("diabetes", diabetes_payload)
        assert result["limitations"]
        assert "not a medical device" in result["disclaimer"]

    def test_higher_glucose_raises_risk(self, diabetes_payload):
        """A directional sanity check that survives retraining."""
        low = self.service.score("diabetes", dict(diabetes_payload, Glucose=85))
        high = self.service.score("diabetes", dict(diabetes_payload, Glucose=195))
        assert high["probability"] > low["probability"]

    def test_contributions_are_returned_and_ordered(self, diabetes_payload):
        result = self.service.score("diabetes", diabetes_payload, top_k=4)
        contributions = result["contributions"]
        assert len(contributions) == 4
        magnitudes = [abs(c["delta"]) for c in contributions]
        assert magnitudes == sorted(magnitudes, reverse=True)
        assert all(c["direction"] in {"increases", "decreases", "neutral"} for c in contributions)

    def test_explanations_can_be_disabled(self, diabetes_payload):
        result = self.service.score("diabetes", diabetes_payload, explain=False)
        assert "contributions" not in result

    def test_scoring_is_deterministic(self, diabetes_payload):
        first = self.service.score("diabetes", diabetes_payload)
        second = self.service.score("diabetes", diabetes_payload)
        assert first["probability"] == second["probability"]

    @pytest.mark.parametrize("condition", ["diabetes", "heart", "parkinsons"])
    def test_example_labels_agree_with_their_own_scores(self, condition):
        """An example calling itself 'above threshold' must actually score above it.

        Regression test. The examples were originally selected using the raw
        record's probability but shipped with the reference-filled vector, so on
        diabetes - the only dataset with substantial missingness - a record
        picked as just-above-threshold scored 0.250 against a threshold of
        0.262 once filled, contradicting its own label.
        """
        for example in self.service.examples(condition):
            result = self.service.score(condition, example["values"])
            label = example["label"]
            if "above threshold" in label:
                assert result["probability"] >= result["threshold"], (
                    f"{condition}: {label!r} scored {result['probability']:.3f}, "
                    f"below the threshold {result['threshold']:.3f}"
                )
            elif "below threshold" in label:
                assert result["probability"] < result["threshold"], (
                    f"{condition}: {label!r} scored {result['probability']:.3f}, "
                    f"at or above the threshold {result['threshold']:.3f}"
                )
            elif label == "Clear positive":
                assert result["flagged"]
            elif label == "Clear negative":
                assert not result["flagged"]

    @pytest.mark.parametrize("condition", ["diabetes", "heart", "parkinsons"])
    def test_every_shipped_example_scores(self, condition):
        for example in self.service.examples(condition):
            result = self.service.score(condition, example["values"])
            # Tolerance is the API's own rounding to 4 decimal places, so this
            # still catches any genuine drift between the artifact's recorded
            # probability and what live scoring returns.
            assert result["probability"] == pytest.approx(example["model_probability"], abs=5e-5), (
                "example probabilities recorded at training time must match live scoring"
            )
