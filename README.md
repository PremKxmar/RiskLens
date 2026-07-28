# RiskLens

**Calibrated, explainable clinical risk screening — three models, one API, every number reproducible.**

[![CI](https://github.com/PremKxmar/RiskLens/actions/workflows/ci.yml/badge.svg)](https://github.com/PremKxmar/RiskLens/actions/workflows/ci.yml)
[![Python 3.9+](https://img.shields.io/badge/python-3.9%2B-blue)](https://www.python.org/)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

RiskLens serves three screening models — type 2 diabetes, coronary artery disease, and
Parkinsonian dysphonia — behind one FastAPI service. Each prediction returns a **calibrated
probability**, the **decision threshold** it is judged against, and **per-feature contributions**
showing what drove the score.

> Research demonstration, not a medical device. See [`docs/USE_CASE.md`](docs/USE_CASE.md).

---

## Results

| Condition | Model | ROC AUC | Avg. precision | Brier | Evaluated on |
|---|---|---|---|---|---|
| Coronary artery disease | extra trees + Platt | **0.945** | 0.948 | 0.100 | 61 held-out patients |
| Type 2 diabetes | logistic regression + interactions | **0.826** | 0.663 | 0.162 | 154 held-out patients |
| Parkinsonian dysphonia | L1 logistic regression | **0.822** | 0.934 | 0.133 | 195 recordings, speaker-grouped CV |

Every figure comes from `make train` and is re-verified by CI on each push. Full detail in
[`docs/MODEL_CARDS.md`](docs/MODEL_CARDS.md).

### Two operating points, because the threshold is a policy choice

RiskLens ships a threshold tuned for **≥85% sensitivity** — in screening, a missed case costs far
more than a recall. That choice buys sensitivity with specificity, so the same models are also
reported at their balance point (max Youden's J) to show discriminative ability separately from
the policy layered on it:

| Condition | Shipped (sensitivity-tuned) | Balanced (Youden's J) |
|---|---|---|
| Heart | 89% sens / 76% spec | 79% sens / **97% spec** — 89% accuracy |
| Diabetes | 83% sens / 60% spec | 65% sens / **85% spec** — 78% accuracy |
| Parkinson's | 86% sens / 56% spec | 56% sens / **94% spec** |

Reporting one column without the other is how a screening model gets misread as a weak one.

---

## The finding worth reading

The Parkinson's dataset has 195 rows — but only **32 speakers**, each contributing ~6 recordings.
Split those rows at random and the same voice lands on both sides of the split, so a model can
identify the speaker and recall their diagnosis instead of detecting pathology.

RiskLens measures the effect rather than assuming it, across two model families:

| Model | Split by recording | Split by speaker | Inflation |
|---|---|---|---|
| `random_forest` | 0.958 | 0.759 | **+0.199** |
| `logreg_l1_C0.1` (shipped) | 0.895 | 0.832 | **+0.063** |

**Leakage severity scales with model capacity.** A 500-tree forest has room to memorise individual
voices; an L1 model keeping a handful of coefficients largely cannot. This is why the leak has to
be measured — selecting a model on randomly-split data would have picked the forest *precisely
because it leaks best*, and reported 0.958.

Every Parkinson's figure in this repo uses speaker-grouped splits. Published accuracy claims near
95% on this dataset generally do not.

---

## What the pipeline does differently

These datasets are the most copied in beginner ML tutorials, and the tutorial recipe — load CSV,
fit `SVC(kernel='linear')`, print `accuracy_score` — produces numbers that look fine and mean
little. The differences that actually move results:

| The usual approach | What RiskLens does | Why |
|---|---|---|
| Trains on the Pima data as-is | Sentinel zeros → `NaN`, imputed inside the CV fold | 48.7% of `Insulin` and 29.6% of `SkinThickness` are literal `0`. A BMI of 0 is not a low reading, it is an absent one — training on them teaches the model that *not being measured* is a risk signal. |
| Random split on the Parkinson's rows | Speaker-grouped splits | See above: up to 0.20 AUC of pure leakage. |
| Raw matrix into `SVC` | Imputation + scaling inside a `Pipeline` | Parkinson's features span 1e-5 to 6e2. Fitting a scaler outside the fold leaks test statistics into training. |
| One model, chosen by hand | 15 pipelines cross-validated, best by ROC AUC | Spans regularisation strength, imputation strategy, kernel and ensemble family. L1 won on Parkinson's — the feature set contains exact algebraic duplicates (`Jitter:DDP` = 3 × `MDVP:RAP`). |
| Reports accuracy | ROC AUC, average precision, Brier, sensitivity, specificity, PPV, NPV | On a 75%-positive dataset, answering "yes" to everything scores 75% accuracy. |
| Hard yes/no output | Calibrated probability | An uncalibrated SVM decision score is not a probability. 0.7 should mean roughly 70% of such patients have the condition. |
| Threshold hardcoded at 0.5 | Tuned on out-of-fold predictions, both operating points reported | 0.5 is a default, not a clinical decision. |
| `float(x)` on form input | Validation against declared clinical ranges | An empty field raised an unhandled `ValueError`; a blood pressure of 1300 produced a confident, meaningless answer. |

---

## Quick start

```bash
git clone https://github.com/PremKxmar/RiskLens.git
cd risklens

make install     # venv + package with dev extras
make serve       # API on http://localhost:8000  (docs at /docs)
```

Models and datasets are committed, so this works immediately with no training run.

```bash
curl -X POST http://localhost:8000/api/v1/conditions/diabetes/predict \
  -H 'Content-Type: application/json' \
  -d '{"values":{"Pregnancies":6,"Glucose":148,"BloodPressure":72,"SkinThickness":35,
                 "Insulin":125,"BMI":33.6,"DiabetesPedigreeFunction":0.627,"Age":50}}'
```

```jsonc
{
  "condition": "diabetes",
  "probability": 0.7688,
  "percent": 76.9,
  "band": "high",
  "headline": "Elevated risk of type 2 diabetes",
  "guidance": "Score is well above the screening threshold. In the intended workflow this record would be prioritised for confirmatory testing.",
  "flagged": true,
  "threshold": 0.262,                    // not 0.5 — tuned for sensitivity
  "baseline_prevalence": 0.349,          // 34.9% of the cohort were positive
  "model": { "name": "logreg_interactions", "calibration": "isotonic", "roc_auc": 0.826, ... },
  "contributions": [
    { "label": "Plasma glucose", "value": 148, "reference_value": 116, "delta": 0.258, "direction": "increases" },
    { "label": "Diabetes pedigree function", "value": 0.627, "reference_value": 0.352, "delta": 0.071, "direction": "increases" }
  ],
  "explanation_note": "Contributions are measured one feature at a time ... they are not an additive decomposition.",
  "limitations": ["The cohort is women of Pima Indian heritage only. ...", ...],
  "disclaimer": "This is a research demonstration, not a medical device. ..."
}
```

### With Docker

```bash
make docker-up          # builds the image and serves on :8000
```

### Rebuilding from scratch

```bash
make all                # install → download data → train → model cards → test
```

Training is seeded and reproducible. CI enforces it by retraining from the raw CSVs and diffing
against the committed metrics, so the README, the model cards and the artifacts cannot drift apart
without turning the build red.

---

## Architecture

```
                    ┌─────────────────────────────────────────┐
                    │  features.py — the feature registry     │
                    │  name · label · unit · range · choices  │
                    └────────────────┬────────────────────────┘
             ┌───────────────────────┼───────────────────────┐
             ▼                       ▼                       ▼
     column order for         request validation      UI form schema over
       training                 (service.py)          GET /conditions
             │                       │                       │
             ▼                       ▼                       ▼
   ┌──────────────────┐      ┌──────────────┐        ┌──────────────┐
   │ data/raw/*.csv   │      │  FastAPI     │◀───────│  Web UI      │
   │       ↓          │      │  service     │        │  (React)     │
   │  loaders.py      │      └──────┬───────┘        └──────────────┘
   │       ↓          │             │
   │  train.py        │──────▶ models/*.joblib
   │  · CV selection  │       models/*.metrics.json
   │  · calibration   │             │
   │  · threshold     │             ▼
   │  · leakage check │       docs/MODEL_CARDS.md  (generated, CI-verified)
   └──────────────────┘
```

**The feature registry is the design.** [`src/risklens/features.py`](src/risklens/features.py)
declares every clinical input once — label, unit, valid range, categorical options, help text.
Training reads its column order, the API validates against its ranges, and the frontend builds its
forms by fetching it over HTTP. **The UI contains no hardcoded clinical knowledge**; adding a
feature to the registry makes it appear in the API schema and the interface without touching
either.

Full walkthrough: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

---

## API

| Endpoint | Purpose |
|---|---|
| `GET /api/v1/health` | Liveness plus per-model readiness. Backs the Docker healthcheck. |
| `GET /api/v1/conditions` | Every condition with its full feature schema — what the frontend renders itself from. |
| `GET /api/v1/conditions/{key}` | One condition, including complete training metrics. |
| `GET /api/v1/conditions/{key}/examples` | Real records from the source dataset spanning the risk range. |
| `GET /api/v1/conditions/{key}/metrics` | Leaderboard, ROC points, calibration bins — shaped for direct plotting. |
| `POST /api/v1/conditions/{key}/predict` | Score one patient. |

Interactive docs at `/docs`, OpenAPI schema at `/openapi.json`.

Validation errors return **422 listing every offending field at once**, so a form can highlight
them all in a single round trip:

```jsonc
{
  "error": "validation_failed",
  "problems": [
    { "field": "Glucose", "code": "out_of_range", "minimum": 40, "maximum": 300,
      "message": "Plasma glucose must be between 40 and 300 mg/dL, got 1480." }
  ]
}
```

---

## Explanations

Each prediction returns per-feature contributions computed by **occlusion against a reference
patient**: replace one feature with the population median (or mode), re-score, report the shift in
probability. All variants are scored in a single batched forward pass.

Exact Shapley values would need 2²² coalitions for the Parkinson's feature set; KernelSHAP would
add a heavy dependency and a sampling-variance budget to explain, for models this small.

The caveat travels in the response body and is displayed by the UI: **contributions do not sum to
the probability.** They are marginal effects measured one feature at a time, so correlated features
each get credit for the same underlying signal. Read them as "which inputs moved this score", not
as an additive decomposition of it.

---

## Project layout

```
src/risklens/
├── features.py          # feature registry — single source of truth
├── conditions.py        # condition metadata, provenance, limitations
├── config.py            # paths, seed, CV folds, target recall
├── service.py           # validation + scoring, framework-independent
├── registry.py          # artifact loading and caching
├── data/
│   ├── download.py      # executable provenance for each dataset
│   └── loaders.py       # cleaning, re-encoding, speaker grouping
├── modeling/
│   ├── pipelines.py     # 15-candidate hyperparameter grid
│   ├── train.py         # CV selection, calibration, threshold tuning, leakage probes
│   ├── evaluate.py      # metrics, ROC points, calibration bins
│   ├── explain.py       # occlusion attribution
│   └── model_card.py    # generates docs/MODEL_CARDS.md
└── api/                 # FastAPI app and response schemas

tests/                   # 98 tests: data cleaning, splits, validation, HTTP contract
docs/                    # use case, architecture, generated model cards, UI prompt
notebooks/archive/       # the original exploratory notebooks, kept for provenance
web/                     # frontend
```

## Development

```bash
make test        # test suite (skips the slow retraining check)
make test-all    # everything
make coverage    # with coverage report
make lint        # ruff check + format --check
make check       # what CI runs
```

CI runs on Python 3.9, 3.11 and 3.12; retrains from raw data and fails if the committed artifacts
do not reproduce; verifies the model cards match the trained models; and builds the Docker image
and smoke-tests a live prediction against it.

## Datasets

All three are public research datasets, committed under `data/raw/` (under 100 KB total) so a
clone runs offline. Provenance is executable — `make data` re-fetches each from its canonical
upstream URL and verifies the row count. See [`data/SOURCES.md`](data/SOURCES.md).

## Deployment

Runs on Render's free tier as two services — a Web Service for the API and a Static Site for the
UI. Step-by-step settings, environment variables and the gotchas in
[`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

## License

MIT — see [LICENSE](LICENSE). The datasets carry their own terms; see `data/SOURCES.md`.
