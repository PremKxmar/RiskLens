# RiskLens

A calibrated clinical risk screening service. Three models — type 2 diabetes, coronary artery
disease, and Parkinsonian vocal dysphonia — behind one FastAPI backend and a React dashboard that
builds itself from the API's schema.

Every prediction returns a **calibrated probability**, the **decision threshold** it is judged
against, **which inputs moved the score**, and **the cohort limitations that constrain it**.

![Python](https://img.shields.io/badge/python-3.11-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React_19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![scikit-learn](https://img.shields.io/badge/scikit--learn-F7931E?logo=scikitlearn&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-green)

**[Live dashboard →](https://risklens-frontend-i5af.onrender.com)**  ·  **[Backend API →](https://risklens-6fs6.onrender.com/docs)**

> Both run on Render's free tier and sleep when idle, so the first request after a quiet spell
> takes ~50 seconds to cold-start. Load the backend link first, then the dashboard.

![RiskLens dashboard](docs/screenshots/home.png)

> **Not a medical device.** This is a research and educational demonstration trained on three small
> public datasets. It does not diagnose anything and must not inform clinical decisions.

---

## Table of Contents

- [Screenshots](#screenshots)
- [Why this exists](#why-this-exists)
- [Results](#results)
- [The finding worth reading](#the-finding-worth-reading)
- [Architecture](#architecture)
- [Tech stack](#tech-stack)
- [What the pipeline does differently](#what-the-pipeline-does-differently)
- [Explanations](#explanations)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [API reference](#api-reference)
- [Datasets](#datasets)
- [Deployment](#deployment)
- [Known limitations](#known-limitations)
- [License](#license)

---

## Screenshots

**Assessment form** — every field, unit, valid range, help text and section heading is fetched from
`GET /api/v1/conditions` and rendered generically. The frontend has no hardcoded clinical
knowledge; adding a feature to the backend registry makes it appear here with no frontend change.

![Assessment form](docs/screenshots/assessment-form.png)

**Typed inputs** — the schema's `kind` and `choices` drive the widget. Categorical features become
segmented controls with their real clinical labels, continuous ones get a slider plus a unit
suffix, and everything validates against the declared range as you type.

![Form controls](docs/screenshots/form-controls.png)

**Vector input for Parkinson's** — its 22 acoustic measures come out of voice-analysis software
like Praat, not a clinician's head, so this condition takes a pasted measurement vector (CSV, TSV,
whitespace or JSON) and shows a parsed mapping with per-row validation before submitting.

![Vector input](docs/screenshots/vector-input.png)

**Result** — the band leads, not the percentage. The gauge places the calibrated score against the
tuned screening threshold and the cohort's base rate, which is the thing people most often get
wrong: the cutoff here is 26%, not 50%.

![Result gauge](docs/screenshots/result-gauge.png)

**Feature contributions** — each input re-scored against a population reference patient, so you can
see what actually moved the number. The note below the chart states plainly that these are marginal
effects and do not sum to the probability.

![Feature contributions](docs/screenshots/result-contributions.png)

**Model validation** — ROC and calibration curves, the full metric set with plain-English glosses,
the evaluation protocol, and the cohort the model was trained on.

![Model metrics](docs/screenshots/model-metrics.png)

**Threshold as a policy choice** — the same model at its shipped sensitivity-tuned threshold and at
its balance point, side by side, with the confusion matrix and the full candidate leaderboard.
Without both columns a screening model reads as weak when it is merely tuned.

![Threshold policy](docs/screenshots/threshold-policy.png)

---

## Why this exists

These three datasets are the most copied in beginner ML tutorials, and the tutorial recipe is
always the same: load a CSV, fit `SVC(kernel='linear')`, print `accuracy_score`, wrap it in a form.
That produces numbers which look excellent and mean very little.

This project is the same three datasets done properly. The models themselves are small and
unremarkable — the interesting content is everything around them: what the data actually contains,
how it has to be split, what the resulting numbers are allowed to claim, and how to present a
probability so it is not misread.

Two examples of the difference:

- The Pima dataset encodes missing measurements as `0`. **48.7% of insulin readings and 29.6% of
  skinfold readings are literal zeros.** A BMI of 0 is not a low reading, it is an absent one.
  Training on them as values teaches the model that *not being measured* is a risk signal.
- The Parkinson's dataset has 195 rows but only **32 speakers**. Splitting rows at random puts the
  same voice on both sides of the split, so the model learns to recognise the speaker rather than
  the disease. See below for what that is worth in ROC AUC.

## Results

| Condition | Model | ROC AUC | Avg. precision | Brier | Evaluated on |
|---|---|---|---|---|---|
| Coronary artery disease | extra trees + Platt | **0.945** | 0.948 | 0.100 | 61 held-out patients |
| Type 2 diabetes | logistic regression + interactions | **0.826** | 0.663 | 0.162 | 154 held-out patients |
| Parkinsonian dysphonia | L1 logistic regression | **0.822** | 0.934 | 0.133 | 195 recordings, speaker-grouped CV |

Every figure is produced by `make train` and re-verified by CI on each push. Full detail, including
confusion matrices and candidate leaderboards, in [`docs/MODEL_CARDS.md`](docs/MODEL_CARDS.md).

### Two operating points

RiskLens ships a threshold tuned for **≥85% sensitivity** — in screening, a missed case costs more
than a false alarm. That trade is a policy choice, not a limit of the model, so both operating
points are reported:

| Condition | Shipped (sensitivity-tuned) | Balanced (max Youden's J) |
|---|---|---|
| Heart | 89% sens / 76% spec | 79% sens / **97% spec** — 89% accuracy |
| Diabetes | 83% sens / 60% spec | 65% sens / **85% spec** — 78% accuracy |
| Parkinson's | 86% sens / 56% spec | 56% sens / **94% spec** |

## The finding worth reading

Split the Parkinson's recordings by speaker instead of at random, and performance drops sharply.
RiskLens measures the effect rather than assuming it, across two model families:

| Model | Split by recording | Split by speaker | Inflation |
|---|---|---|---|
| `random_forest` | 0.958 | 0.759 | **+0.199** |
| `logreg_l1_C0.1` (shipped) | 0.895 | 0.832 | **+0.063** |

**Leakage severity scales with model capacity.** A 500-tree forest has room to memorise individual
voices; an L1 model keeping a handful of coefficients largely cannot. This is why the leak has to be
measured rather than assumed — selecting a model on randomly-split data would have picked the
forest *precisely because it leaks best*, and reported 0.958.

Every Parkinson's figure in this repository uses speaker-grouped splits. Published accuracy claims
near 95% on this dataset generally do not.

## Architecture

```
                    ┌─────────────────────────────────────────┐
                    │  features.py — the feature registry     │
                    │  name · label · unit · range · choices  │
                    └────────────────┬────────────────────────┘
             ┌───────────────────────┼───────────────────────┐
             ▼                       ▼                       ▼
     column order for         request validation      UI form schema over
        training                (service.py)          GET /conditions
             │                       │                       │
             ▼                       ▼                       ▼
   ┌──────────────────┐      ┌──────────────┐        ┌──────────────┐
   │ data/raw/*.csv   │      │  FastAPI     │◀───────│  React SPA   │
   │       ↓          │      │  service     │  HTTP  │  (Vite)      │
   │  loaders.py      │      └──────┬───────┘        └──────────────┘
   │       ↓          │             │
   │  train.py        │──────▶ models/*.joblib
   │  · CV selection  │       models/*.metrics.json
   │  · calibration   │             │
   │  · threshold     │             ▼
   │  · leakage probe │       docs/MODEL_CARDS.md  (generated, CI-verified)
   └──────────────────┘
```

**The feature registry is the design.** [`src/risklens/features.py`](src/risklens/features.py)
declares every clinical input once — label, unit, valid range, categorical options, help text,
and whether a `0` means "not measured". From that single declaration comes the training column
order, the sentinel-zero cleaning rule, the API's validation and error messages, the explanation
baseline, and the form the UI renders.

The alternative is the same clinical range written in four places — an HTML `min` attribute, a
pydantic validator, a training assertion and a comment — which drift apart the first time anyone
changes one.

### Why imputation lives in the Pipeline

`loaders.py` converts sentinel zeros to `NaN` and stops. The `SimpleImputer` is the first step of
every candidate `Pipeline`, so it is fitted on training folds only. Imputing in the loader would
compute medians over rows that later become the test split — every reported metric would be
quietly optimistic while the code looked correct. The same argument applies to `StandardScaler`.

### Why evaluation differs by condition

**`held_out_test`** (diabetes, heart) — a stratified 20% split is set aside before model selection,
calibration and threshold tuning, and scored exactly once at the end.

**`pooled_grouped_cv`** (Parkinson's) — with only 8 healthy control speakers, a single
speaker-grouped holdout would estimate specificity from about ten recordings by two people. Instead
every speaker is used as test data exactly once via pooled out-of-fold predictions. The tradeoff —
model family and threshold selected on the same folds — is stated on the model card rather than
buried.

`StratifiedGroupKFold` was not usable here: it stratifies on *row* labels under a group constraint,
and with 24 patient speakers against 8 controls it produces folds containing no controls at all,
which reads as a broken model but is a broken split. Since every speaker carries one constant
label, `train._subject_folds` stratifies the 32 speakers directly.

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| API | FastAPI + Pydantic v2 | Typed request/response, OpenAPI for free |
| Models | scikit-learn Pipelines | Imputation and scaling fitted inside each CV fold |
| Calibration | `CalibratedClassifierCV` | An SVM decision score is not a probability |
| Artifacts | joblib | Model, feature order, threshold, bands and examples in one file |
| Frontend | React 19 + TypeScript + Vite | Typed API surface, fast builds |
| Styling | Tailwind v4 | Compiled ahead of time, class-based dark mode |
| Charts | Recharts | Declarative; ROC and calibration curves arrive plot-ready |
| Container | Docker, multi-stage | Runtime image carries no build or training deps |
| CI | GitHub Actions | Tests, retraining reproducibility, frontend build, live Docker prediction |

## What the pipeline does differently

| The usual approach | What RiskLens does | Why it matters |
|---|---|---|
| Trains on Pima as-is | Sentinel zeros → `NaN`, imputed inside the fold | 48.7% of `Insulin` is a literal `0` |
| Random split on Parkinson's | Speaker-grouped splits | Up to 0.20 AUC of pure leakage |
| Raw matrix into `SVC` | Imputation + scaling inside a `Pipeline` | Features span 1e-5 to 6e2; fitting outside the fold leaks |
| One model, chosen by hand | 15 pipelines cross-validated | Regularisation strength, imputation strategy, kernel, ensemble family |
| Reports accuracy | ROC AUC, AP, Brier, sens/spec, PPV/NPV | On a 75%-positive set, "yes" to everything scores 75% |
| Hard yes/no output | Calibrated probability | 0.7 should mean ~70% of such patients have it |
| Threshold hardcoded at 0.5 | Tuned out-of-fold, both operating points reported | 0.5 is a default, not a clinical decision |
| `float(x)` on form input | Validation against declared clinical ranges | Empty field raised `ValueError`; BP of 1300 gave a confident answer |

## Explanations

Each prediction returns per-feature contributions computed by **occlusion against a reference
patient**: replace one feature with the population median (or mode), re-score, report the shift in
probability. All variants are scored in a single batched forward pass.

Exact Shapley values would need 2²² coalitions for the Parkinson's feature set; KernelSHAP would add
a heavy dependency and a sampling-variance budget to explain, for models this small.

The caveat travels in the response body and is rendered in the UI: **contributions do not sum to the
probability.** They are marginal effects measured one feature at a time, so correlated features each
take credit for the same signal — and `Jitter:DDP` is by construction exactly three times
`MDVP:RAP`. Read them as "which inputs moved this score", not as a decomposition of it.

## Project structure

```
.
├── src/risklens/
│   ├── features.py          Feature registry — single source of truth
│   ├── conditions.py        Condition metadata, provenance, limitations
│   ├── config.py            Paths, seed, CV folds, target recall
│   ├── service.py           Validation + scoring, framework-independent
│   ├── registry.py          Artifact loading, caching, version guards
│   ├── data/
│   │   ├── download.py      Executable provenance for each dataset
│   │   └── loaders.py       Cleaning, UCI re-encoding, speaker grouping
│   ├── modeling/
│   │   ├── pipelines.py     15-candidate hyperparameter grid
│   │   ├── train.py         CV selection, calibration, threshold, leakage probes
│   │   ├── evaluate.py      Metrics, ROC points, calibration bins
│   │   ├── explain.py       Occlusion attribution
│   │   └── model_card.py    Generates docs/MODEL_CARDS.md
│   └── api/                 FastAPI app and response schemas
│
├── web/
│   ├── src/components/      DynamicForm, ThresholdGauge, ContributionsChart,
│   │                        VectorPasteArea, Navbar, ApiSettingsModal
│   ├── src/pages/           Home, Assessment, Result, Model
│   ├── src/lib/api.ts       Every fetch call; mock fallback when API is down
│   └── src/types/api.ts     Mirrors the backend response schemas
│
├── models/                  Trained artifacts + metrics JSON (committed)
├── data/raw/                Three source datasets (committed, <100 KB)
├── tests/                   103 tests
└── docs/MODEL_CARDS.md      Generated from metrics, verified by CI
```

## Getting started

**Prerequisites:** Python 3.11+, Node.js 18+

```bash
git clone https://github.com/PremKxmar/RiskLens.git
cd RiskLens
```

### Backend

```bash
make install     # venv + package with dev extras
make serve       # http://localhost:8000  (docs at /docs)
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
  "probability": 0.7688,
  "band": "high",
  "headline": "Elevated risk of type 2 diabetes",
  "threshold": 0.262,                    // not 0.5 — tuned for sensitivity
  "baseline_prevalence": 0.349,          // 34.9% of the cohort were positive
  "contributions": [
    { "label": "Plasma glucose", "value": 148, "reference_value": 116, "delta": 0.258 }
  ],
  "limitations": ["The cohort is women of Pima Indian heritage only. ...'"],
  "disclaimer": "This is a research demonstration, not a medical device. ..."
}
```

### Frontend

```bash
cd web
cp .env.example .env       # VITE_API_BASE_URL=http://localhost:8000
npm install
npm run dev                # http://localhost:3000
```

`http://localhost:3000` is in the API's default CORS allowlist. Serving from elsewhere means
setting `RISKLENS_CORS_ORIGINS` on the API.

If the API is unreachable the UI falls back to `src/lib/mockData.ts` and the navbar badge switches
from **API Live** to **Mock**. That mock is generated from the real `models/*.metrics.json`, so the
offline demo never shows figures the API would contradict — CI fails if the two drift apart.

### Other commands

```bash
make all         # install → download data → train → model cards → test
make test        # test suite (skips the slow retraining check)
make lint        # ruff check + format --check
make docker-up   # build the image and serve on :8000
```

Training is seeded and reproducible. CI retrains from the raw CSVs and fails if the committed
artifacts do not reproduce, so the README, the model cards and the artifacts cannot drift apart
without turning the build red.

## API reference

| Method | Endpoint | Returns |
|---|---|---|
| `GET` | `/api/v1/health` | Liveness plus per-model readiness; backs the Docker healthcheck |
| `GET` | `/api/v1/conditions` | Every condition with its full feature schema — what the UI renders itself from |
| `GET` | `/api/v1/conditions/{key}` | One condition including complete training metrics |
| `GET` | `/api/v1/conditions/{key}/examples` | Real records from the source dataset spanning the risk range |
| `GET` | `/api/v1/conditions/{key}/metrics` | Leaderboard, ROC points, calibration bins — plot-ready |
| `POST` | `/api/v1/conditions/{key}/predict` | Score one patient |

Interactive docs at `/docs`, OpenAPI schema at `/openapi.json`.

Validation errors return **422 listing every offending field at once**, so a form can highlight them
all in one round trip:

```jsonc
{
  "error": "validation_failed",
  "problems": [
    { "field": "Glucose", "code": "out_of_range", "minimum": 40, "maximum": 300,
      "message": "Plasma glucose must be between 40 and 300 mg/dL, got 1480." }
  ]
}
```

Codes are stable: `missing`, `not_a_number`, `not_finite`, `out_of_range`, `invalid_choice`,
`not_an_integer`, `unknown_field`.

## Datasets

All three are public research datasets, committed under `data/raw/` because they total under
100 KB and a clone should run offline. `make data` re-fetches each from its canonical URL and
verifies the row count, refusing to overwrite on a mismatch.

| File | Rows | Source | Citation |
|---|---|---|---|
| `pima_diabetes.csv` | 768 | [OpenML 37](https://www.openml.org/d/37) | Smith et al. (1988) |
| `heart_cleveland.csv` | 303 | [UCI 45](https://archive.ics.uci.edu/dataset/45/heart+disease) | Janosi et al. (1989) |
| `parkinsons.csv` | 195 | [UCI 174](https://archive.ics.uci.edu/dataset/174/parkinsons) | Little et al. (2007) |

The heart data is loaded from the authoritative `processed.cleveland.data` rather than a Kaggle
mirror, because the widely circulated `heart.csv` is a re-encoded copy whose transformation is
undocumented and whose mirrors disagree on the `thal` and `cp` encodings. `loaders.load_heart`
performs the re-encoding explicitly: `cp` 1–4 → 0–3, `slope` 1–3 → 0–2, `thal` 3/6/7 → 0/1/2, and
the 0–4 vessel count binarised.

The UCI datasets are CC BY 4.0. Cite the original papers in derived work.

## Deployment

Two Render free-tier services. No Blueprint needed.

**Backend** — New → Web Service, Python 3:

| Setting | Value |
|---|---|
| Build Command | `pip install .` |
| Start Command | `uvicorn risklens.api.main:app --host 0.0.0.0 --port $PORT` |
| Health Check Path | `/api/v1/health` |
| Env | `RISKLENS_ROOT=/opt/render/project/src`, `RISKLENS_CORS_ORIGINS=<frontend URL>` |

`RISKLENS_ROOT` is not optional. `config.py` resolves `models/` relative to the package's own
`__file__`, and `pip install .` copies the package into `site-packages`, so without it the model
directory resolves somewhere that does not exist — the service starts, passes its health route, and
reports every model unavailable.

**Frontend** — New → Static Site:

| Setting | Value |
|---|---|
| Root Directory | `web` |
| Build Command | `npm ci && npm run build` |
| Publish Directory | `dist` |
| Env | `VITE_API_BASE_URL=<backend URL>` |
| Rewrite | `/*` → `/index.html` |

Set `VITE_API_BASE_URL` before the first build — Vite inlines it at build time, so changing it later
needs *Clear build cache & deploy*, not a restart. The rewrite rule is what stops deep links and
refreshes from 404ing, and it must be a Rewrite rather than a Redirect.

Python is pinned to 3.11.9 via `.python-version`. `scikit-learn` is pinned to `>=1.6,<1.7` because
the shipped models are pickles and scikit-learn makes no cross-version pickle guarantee; the
registry enforces the same constraint at load time.

## Known limitations

Being upfront about what this is and is not:

- **Nothing here is clinically validated.** Three small public research datasets from the 1980s,
  never prospectively validated, not registered as a medical device anywhere.
- **The Pima model does not transfer.** Its cohort is women of Pima Indian heritage aged 21+, whose
  diabetes prevalence is several times the US average. No men appear in the training data at all.
- **The heart cohort is spectrum-biased.** Every patient had *already been referred for
  angiography*, so the model has never seen a low-risk walk-in. Applied to a general clinic it will
  overestimate risk.
- **Parkinson's specificity is 56%** at the shipped threshold, on 32 speakers of whom 8 are
  controls. It clears few healthy voices. The confidence interval around every figure here is wide.
- **61 test patients** back the 0.945 heart AUC. That number is real and its interval is broad.
- **Contributions are not additive.** Occlusion measures one feature at a time; correlated features
  double-count.
- **No persistence.** The API is stateless — no database, no logging of inputs. That is a deliberate
  privacy property, not a missing feature, but it also means there is no audit trail.
- **Subgroup fairness is unmeasured**, and two of the three datasets cannot support it.

## License

MIT © Prem Kumar R

The datasets carry their own licences and citation requirements, which this licence does not
modify. GeoLite-style redistribution restrictions do not apply here, but please cite the original
papers listed above.
