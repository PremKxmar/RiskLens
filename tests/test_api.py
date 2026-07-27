"""HTTP contract tests.

The frontend renders itself from these responses, so their shape is a contract,
not an implementation detail.
"""

from __future__ import annotations

import pytest

from tests.conftest import requires_models

HEART_PAYLOAD = {
    "age": 58,
    "sex": 1,
    "cp": 3,
    "trestbps": 140,
    "chol": 289,
    "fbs": 0,
    "restecg": 0,
    "thalach": 124,
    "exang": 1,
    "oldpeak": 1.0,
    "slope": 1,
    "ca": 0,
    "thal": 2,
}


def test_root_advertises_docs_and_disclaimer(client):
    body = client.get("/").json()
    assert body["docs"] == "/docs"
    assert "not a medical device" in body["disclaimer"]


def test_openapi_schema_is_generated(client):
    schema = client.get("/openapi.json").json()
    assert schema["info"]["title"] == "RiskLens API"
    assert "/api/v1/conditions/{key}/predict" in schema["paths"]


def test_health(client):
    body = client.get("/api/v1/health").json()
    assert body["status"] in {"ok", "degraded"}
    assert set(body["models"]) == {"diabetes", "heart", "parkinsons"}


class TestConditionMetadata:
    def test_lists_all_three(self, client):
        body = client.get("/api/v1/conditions").json()
        assert [c["key"] for c in body["conditions"]] == ["diabetes", "heart", "parkinsons"]

    def test_features_carry_everything_a_form_needs(self, client):
        body = client.get("/api/v1/conditions").json()
        for condition in body["conditions"]:
            assert condition["features"], f"{condition['key']} has no features"
            assert condition["limitations"], "every model must ship its limitations"
            for feature in condition["features"]:
                assert feature["label"] and feature["description"]
                assert feature["minimum"] < feature["maximum"]
                assert feature["minimum"] <= feature["typical"] <= feature["maximum"]
                assert feature["kind"] in {"number", "integer", "categorical", "binary"}
                if feature["kind"] in {"categorical", "binary"}:
                    assert feature["choices"], f"{feature['name']} needs choices"

    def test_feature_counts(self, client):
        counts = {
            c["key"]: len(c["features"])
            for c in client.get("/api/v1/conditions").json()["conditions"]
        }
        assert counts == {"diabetes": 8, "heart": 13, "parkinsons": 22}

    def test_features_can_be_omitted(self, client):
        body = client.get("/api/v1/conditions?include_features=false").json()
        assert "features" not in body["conditions"][0]

    def test_unknown_condition_is_404(self, client):
        response = client.get("/api/v1/conditions/lupus")
        assert response.status_code == 404
        assert response.json()["error"] == "unknown_condition"


@requires_models
class TestPredict:
    def test_diabetes_prediction_shape(self, client, diabetes_payload):
        response = client.post(
            "/api/v1/conditions/diabetes/predict", json={"values": diabetes_payload}
        )
        assert response.status_code == 200
        body = response.json()
        assert 0 <= body["probability"] <= 1
        assert body["band"] in {"low", "elevated", "high"}
        assert body["condition"] == "diabetes"
        assert body["model"]["roc_auc"] > 0.5
        assert body["contributions"]
        assert body["limitations"]

    def test_heart_prediction(self, client):
        response = client.post("/api/v1/conditions/heart/predict", json={"values": HEART_PAYLOAD})
        assert response.status_code == 200
        assert 0 <= response.json()["probability"] <= 1

    def test_out_of_range_returns_422_with_field_details(self, client, diabetes_payload):
        response = client.post(
            "/api/v1/conditions/diabetes/predict",
            json={"values": dict(diabetes_payload, Glucose=1480)},
        )
        assert response.status_code == 422
        body = response.json()
        assert body["error"] == "validation_failed"
        problem = next(p for p in body["problems"] if p["field"] == "Glucose")
        assert problem["code"] == "out_of_range"
        assert "between 40 and 300" in problem["message"]

    def test_empty_payload_lists_every_missing_field(self, client):
        response = client.post("/api/v1/conditions/diabetes/predict", json={"values": {}})
        assert response.status_code == 422
        assert len(response.json()["problems"]) == 8

    def test_predict_on_unknown_condition_is_404(self, client, diabetes_payload):
        response = client.post(
            "/api/v1/conditions/lupus/predict", json={"values": diabetes_payload}
        )
        assert response.status_code == 404

    def test_top_k_is_bounded(self, client, diabetes_payload):
        response = client.post(
            "/api/v1/conditions/diabetes/predict",
            json={"values": diabetes_payload, "top_k": 0},
        )
        assert response.status_code == 422


@requires_models
class TestExamplesAndMetrics:
    @pytest.mark.parametrize("condition", ["diabetes", "heart", "parkinsons"])
    def test_examples_are_complete_and_scorable(self, client, condition):
        examples = client.get(f"/api/v1/conditions/{condition}/examples").json()
        assert examples
        n_features = len(client.get(f"/api/v1/conditions/{condition}").json()["features"])
        for example in examples:
            assert len(example["values"]) == n_features
            response = client.post(
                f"/api/v1/conditions/{condition}/predict",
                json={"values": example["values"]},
            )
            assert response.status_code == 200, response.text

    @pytest.mark.parametrize("condition", ["diabetes", "heart", "parkinsons"])
    def test_metrics_are_plot_ready(self, client, condition):
        metrics = client.get(f"/api/v1/conditions/{condition}/metrics").json()
        evaluation = metrics["evaluation"]
        assert 0.5 < evaluation["roc_auc"] <= 1.0
        assert evaluation["roc_curve"] and {"fpr", "tpr"} <= set(evaluation["roc_curve"][0])
        assert evaluation["calibration"]
        assert {"mean_predicted", "observed_rate", "count"} <= set(evaluation["calibration"][0])
        assert metrics["leaderboard"]

    def test_detail_includes_threshold_and_reference_patient(self, client):
        body = client.get("/api/v1/conditions/diabetes").json()
        assert body["model_available"] is True
        assert 0 < body["threshold"] < 1
        assert len(body["reference_patient"]) == 8
