"""FastAPI application.

Design note: the frontend does not hardcode a single clinical field. It calls
``GET /api/v1/conditions``, receives every feature with its label, unit, range,
choices and help text, and renders forms from that. Adding a feature to
``features.py`` therefore changes the UI without touching the UI. This is why
the metadata endpoints are as detailed as they are.

Run locally::

    uvicorn risklens.api.main:app --reload
"""

from __future__ import annotations

import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .. import __version__
from ..conditions import UnknownCondition, all_conditions, get_condition
from ..registry import ModelNotAvailable, default_registry
from ..service import DISCLAIMER, ScoringService, ValidationError
from .schemas import (
    ErrorResponse,
    ExampleOut,
    HealthResponse,
    PredictRequest,
    PredictResponse,
)

logger = logging.getLogger("risklens.api")

API_PREFIX = "/api/v1"

DESCRIPTION = """
Calibrated, explainable risk screening for three conditions, served from models
trained by `python -m risklens.modeling.train`.

Every prediction returns a **calibrated probability** (not a bare yes/no), the
**decision threshold** it is being compared against, **per-feature
contributions**, and the **documented limitations** of the model that produced
it. Clients are expected to display the limitations.

This is a research demonstration, not a medical device.
"""


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Load every artifact at startup. Failing fast and loudly here beats
    # surfacing a missing-model error on a user's first prediction.
    registry = default_registry()
    results = registry.warm()
    for key, error in results.items():
        if error:
            logger.warning("model %s unavailable: %s", key, error)
        else:
            logger.info("model %s loaded", key)
    if all(error is not None for error in results.values()):
        logger.error(
            "No models could be loaded from %s. Run `make train` before serving.",
            registry.models_dir,
        )
    yield


app = FastAPI(
    title="RiskLens API",
    version=__version__,
    description=DESCRIPTION,
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
)

# The frontend is served separately (Vite dev server, or a static host), so it
# is always cross-origin. Defaults cover local development; override in
# production with a comma-separated RISKLENS_CORS_ORIGINS.
_origins = os.environ.get(
    "RISKLENS_CORS_ORIGINS",
    "http://localhost:5173,http://localhost:3000,http://127.0.0.1:5173",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in _origins.split(",") if o.strip()],
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)

service = ScoringService()


# ---------------------------------------------------------------------------
# error handling
# ---------------------------------------------------------------------------


@app.exception_handler(ValidationError)
async def handle_validation_error(request: Request, exc: ValidationError) -> JSONResponse:
    """422 with every offending field, so a form can highlight them all at once."""
    return JSONResponse(
        status_code=422,
        content=ErrorResponse(
            error="validation_failed",
            detail="One or more submitted values are missing or out of range.",
            problems=exc.errors,
        ).model_dump(exclude_none=True),
    )


@app.exception_handler(ModelNotAvailable)
async def handle_model_unavailable(request: Request, exc: ModelNotAvailable) -> JSONResponse:
    return JSONResponse(
        status_code=503,
        content=ErrorResponse(error="model_unavailable", detail=str(exc)).model_dump(
            exclude_none=True
        ),
    )


@app.exception_handler(UnknownCondition)
async def handle_unknown_condition(request: Request, exc: UnknownCondition) -> JSONResponse:
    return JSONResponse(
        status_code=404,
        content=ErrorResponse(error="unknown_condition", detail=str(exc).strip("\"'")).model_dump(
            exclude_none=True
        ),
    )


# ---------------------------------------------------------------------------
# routes
# ---------------------------------------------------------------------------


@app.get("/", include_in_schema=False)
async def root() -> dict:
    return {
        "name": "RiskLens API",
        "version": __version__,
        "docs": "/docs",
        "conditions": f"{API_PREFIX}/conditions",
        "disclaimer": DISCLAIMER,
    }


@app.get(f"{API_PREFIX}/health", response_model=HealthResponse, tags=["meta"])
async def health() -> HealthResponse:
    """Liveness plus per-model readiness. Used by the Docker healthcheck."""
    registry = default_registry()
    statuses = {}
    for condition in all_conditions():
        try:
            model = registry.get(condition.key)
            statuses[condition.key] = {
                "loaded": True,
                "selected_model": model.metadata.get("selected_model"),
                "trained_at": model.metadata.get("trained_at"),
            }
        except (ModelNotAvailable, KeyError) as exc:
            statuses[condition.key] = {"loaded": False, "error": str(exc)}

    any_loaded = any(s["loaded"] for s in statuses.values())
    return HealthResponse(
        status="ok" if any_loaded else "degraded",
        version=__version__,
        models=statuses,
    )


@app.get(f"{API_PREFIX}/conditions", tags=["metadata"])
async def list_conditions(
    include_features: bool = Query(True, description="Embed the full feature schema."),
) -> dict:
    """Everything a client needs to render the whole application.

    Returns each condition's description, dataset provenance, limitations and -
    by default - its complete feature schema with labels, units, valid ranges
    and choice lists. A frontend built against this endpoint needs no hardcoded
    clinical knowledge of its own.
    """
    registry = default_registry()
    available = set(registry.available())

    payload = []
    for condition in all_conditions():
        item = condition.to_dict(include_features=include_features)
        item["model_available"] = condition.key in available
        payload.append(item)

    return {"conditions": payload, "disclaimer": DISCLAIMER}


@app.get(f"{API_PREFIX}/conditions/{{key}}", tags=["metadata"])
async def describe_condition(key: str) -> dict:
    """One condition, including the full metrics of its trained model."""
    condition = get_condition(key)
    payload = condition.to_dict(include_features=True)

    try:
        model = default_registry().get(key)
    except ModelNotAvailable:
        payload["model_available"] = False
        return payload

    payload["model_available"] = True
    payload["threshold"] = model.threshold
    payload["bands"] = model.bands
    payload["reference_patient"] = model.reference_row
    payload["metrics"] = model.metadata
    return payload


@app.get(
    f"{API_PREFIX}/conditions/{{key}}/examples",
    response_model=list[ExampleOut],
    tags=["metadata"],
)
async def condition_examples(key: str) -> list[dict]:
    """Real records from the source dataset spanning the risk range.

    Chiefly for the Parkinson's screen, whose 22 acoustic measurements come out
    of voice-analysis software and cannot sensibly be typed by hand.
    """
    get_condition(key)
    return service.examples(key)


@app.post(
    f"{API_PREFIX}/conditions/{{key}}/predict",
    response_model=PredictResponse,
    responses={
        422: {"model": ErrorResponse, "description": "Values missing or out of range"},
        503: {"model": ErrorResponse, "description": "Model not trained yet"},
    },
    tags=["prediction"],
)
async def predict(key: str, request: PredictRequest) -> dict:
    """Score one patient.

    Returns a calibrated probability with the threshold it is compared against,
    the risk band, per-feature contributions, and the model's limitations.
    """
    get_condition(key)
    return service.score(key, request.values, explain=request.explain, top_k=request.top_k)


@app.get(f"{API_PREFIX}/conditions/{{key}}/metrics", tags=["metadata"])
async def condition_metrics(key: str) -> dict:
    """Full training metrics: leaderboard, ROC curve points, calibration bins.

    Shaped for direct plotting - `evaluation.roc_curve` and
    `evaluation.calibration` are arrays of points ready to hand to a charting
    library without reshaping.
    """
    get_condition(key)
    try:
        return default_registry().get(key).metadata
    except ModelNotAvailable as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
