"""Request and response models for the HTTP API.

Field-level validation of the clinical values themselves is *not* done here.
Each condition has a different feature set, so expressing it as static pydantic
models would mean three hand-maintained schemas that silently drift from
``features.py``. Instead the request carries an open mapping and
``service.validate_values`` checks it against the feature registry, which is the
single source of truth. The response schemas below exist to document the API
shape in the generated OpenAPI spec.
"""

from __future__ import annotations

from typing import Any, Optional

from pydantic import BaseModel, ConfigDict, Field


class PredictRequest(BaseModel):
    values: dict[str, float] = Field(
        ...,
        description="Feature name to value. Every feature listed by "
        "GET /api/v1/conditions/{key} is required.",
        json_schema_extra={
            "example": {
                "Pregnancies": 6,
                "Glucose": 148,
                "BloodPressure": 72,
                "SkinThickness": 35,
                "Insulin": 125,
                "BMI": 33.6,
                "DiabetesPedigreeFunction": 0.627,
                "Age": 50,
            }
        },
    )
    explain: bool = Field(True, description="Include per-feature contributions.")
    top_k: int = Field(6, ge=1, le=32, description="How many contributions to return.")


class ContributionOut(BaseModel):
    feature: str
    label: str
    unit: Optional[str] = None
    value: float
    reference_value: float
    delta: float = Field(
        ..., description="Signed change in probability attributed to this feature."
    )
    direction: str = Field(..., description="increases | decreases | neutral")


class ModelSummaryOut(BaseModel):
    name: Optional[str] = None
    calibration: Optional[str] = None
    trained_at: Optional[str] = None
    evaluation_protocol: Optional[str] = None
    roc_auc: Optional[float] = None
    sensitivity: Optional[float] = None
    specificity: Optional[float] = None


class PredictResponse(BaseModel):
    # `model` is a natural name for the field describing which estimator scored
    # this request, but pydantic v2 reserves the `model_` prefix. Releasing the
    # namespace keeps the API's JSON readable rather than renaming the field.
    model_config = ConfigDict(protected_namespaces=())

    condition: str
    condition_name: str
    probability: float = Field(..., description="Calibrated probability in [0, 1].")
    percent: float
    band: str = Field(..., description="low | elevated | high")
    headline: str
    guidance: str
    flagged: bool = Field(..., description="Whether the score meets the screening threshold.")
    threshold: float
    bands: dict[str, float]
    baseline_prevalence: float = Field(
        ..., description="Positive rate in the training cohort, for comparison against the score."
    )
    model: ModelSummaryOut
    contributions: Optional[list[ContributionOut]] = None
    explanation_note: Optional[str] = None
    limitations: list[str]
    disclaimer: str


class ExampleOut(BaseModel):
    label: str
    actual_outcome: int
    model_probability: float
    values: dict[str, float]
    imputed_features: list[str] = []


class ValidationProblem(BaseModel):
    field: str
    message: str
    code: str
    minimum: Optional[float] = None
    maximum: Optional[float] = None


class ErrorResponse(BaseModel):
    error: str
    detail: str
    problems: Optional[list[ValidationProblem]] = None


class HealthResponse(BaseModel):
    status: str
    version: str
    models: dict[str, Any]
