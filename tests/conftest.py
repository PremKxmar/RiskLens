from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from risklens.registry import ModelNotAvailable, default_registry


def _models_present() -> bool:
    registry = default_registry()
    return all(error is None for error in registry.warm().values())


#: Tests that need trained artifacts are skipped rather than failed when the
#: models have not been built yet, so `pytest` is useful on a fresh clone. CI
#: runs `make train` first, so there the models are always present.
requires_models = pytest.mark.skipif(
    not _models_present(),
    reason="trained models not found; run `make train`",
)


@pytest.fixture(scope="session")
def client() -> TestClient:
    from risklens.api.main import app

    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture(scope="session")
def diabetes_payload() -> dict:
    return {
        "Pregnancies": 6,
        "Glucose": 148,
        "BloodPressure": 72,
        "SkinThickness": 35,
        "Insulin": 125,
        "BMI": 33.6,
        "DiabetesPedigreeFunction": 0.627,
        "Age": 50,
    }


@pytest.fixture(scope="session")
def loaded_diabetes():
    try:
        return default_registry().get("diabetes")
    except ModelNotAvailable:
        pytest.skip("diabetes model not trained")
