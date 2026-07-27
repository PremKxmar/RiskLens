# Architecture

## The organising idea

One registry describes every clinical input the system knows about. Everything else derives from
it.

```python
# src/risklens/features.py
Feature(
    name="Glucose",                  # column name in the training data
    label="Plasma glucose",          # what the UI shows
    kind="number",
    unit="mg/dL",
    minimum=40, maximum=300,         # what the API accepts
    typical=117,                     # form prefill and explanation baseline
    zero_is_missing=True,            # 0 means "not measured" in this dataset
    group="Blood work",              # UI sectioning
    description="Plasma glucose concentration 2 hours into an OGTT.",
)
```

That single declaration produces:

- the **column order** `train.py` builds its feature matrix in,
- the **imputation rule** — `zero_is_missing` drives the sentinel-zero cleaning in `loaders.py`,
- the **validation** the API enforces (`40 ≤ x ≤ 300`, numeric, finite),
- the **error message** a client sees on a bad value,
- the **form field** the web UI renders — label, unit suffix, min/max, help text, group heading,
- the **reference value** used as the occlusion baseline for explanations.

Adding a feature is one edit. Nothing else needs to know it happened. The frontend in particular
contains **no hardcoded clinical knowledge** — it fetches `GET /api/v1/conditions` and renders
whatever it is told about.

This matters because the alternative is the same clinical range written in four places (the form's
`min` attribute, a pydantic validator, a training-time assertion, and a comment) which drift apart
the first time anyone changes one of them.

---

## Data flow

```
data/raw/*.csv
      │
      │  loaders.py — cleaning only, never imputation
      │  · Pima sentinel zeros → NaN
      │  · UCI heart codes re-encoded (cp 1-4→0-3, thal 3/6/7→0/1/2, num>0→binary)
      │  · Parkinson's speaker id extracted from `name`
      ▼
  (X, y, groups)
      │
      │  train.py
      │  ┌─ 1. hold out 20% (or, when grouped, plan for pooled CV)
      │  ├─ 2. cross-validate 5 candidate pipelines → pick best ROC AUC
      │  ├─ 3. wrap in CalibratedClassifierCV
      │  ├─ 4. tune threshold on out-of-fold predictions for ≥85% sensitivity
      │  ├─ 5. refit on the full training split
      │  ├─ 6. score once on the held-out split
      │  └─ 7. pick example patients spanning the risk range
      ▼
models/{key}.joblib          models/{key}.metrics.json
  · fitted calibrated model    · leaderboard, ROC points, calibration bins
  · feature_names (ordered)    · threshold, confusion matrix, leakage check
  · reference_row              └──────────┐
  · threshold, bands                      │ model_card.py
  · examples                              ▼
      │                          docs/MODEL_CARDS.md  (generated; CI checks it)
      │  registry.py — load once, cache, verify artifact_format
      ▼
  LoadedModel
      │  service.py — validate → predict → explain → attach caveats
      ▼
  FastAPI  ──HTTP──▶  Web UI
```

---

## Why imputation lives in the Pipeline, not the loader

`loaders.py` converts sentinel zeros to `NaN` and stops there. The `SimpleImputer` is the first
step of every candidate `Pipeline`, so it is fitted on the training folds only.

Imputing in the loader would compute medians over the whole dataset, including the rows that later
become the test split. Every reported metric would then be slightly optimistic, in a way that is
invisible — the code looks correct and the numbers look plausible. This is the most common silent
error in tutorial ML code, and it is why the loader returns `NaN` rather than a filled matrix.

The same argument applies to `StandardScaler`, which is why it is also a pipeline step rather than
a preprocessing call.

---

## Why the evaluation protocol differs by condition

`train.py` supports two protocols and chooses per dataset.

**`held_out_test`** — diabetes and heart. A stratified 20% split is set aside before model
selection, calibration and threshold tuning, and scored exactly once at the end. This is the
default and the stronger protocol.

**`pooled_grouped_cv`** — Parkinson's. Its 195 rows are ~6 recordings each from 32 speakers, of
whom only 8 are healthy controls. A single speaker-grouped holdout gets 1–2 control speakers, so
specificity would be estimated from roughly ten recordings by two people — a number with no
meaningful precision. Instead every speaker is used as test data exactly once via pooled
out-of-fold predictions from speaker-grouped cross-validation.

The tradeoff is stated on the model card rather than buried: model family and threshold were
selected using the same folds, so those figures carry mild selection optimism.

### The speaker-grouping problem, and why `StratifiedGroupKFold` was not enough

The obvious tool is `sklearn.model_selection.StratifiedGroupKFold`. It stratifies on **row**
labels under a group constraint, and with 24 patient speakers against 8 control speakers it
produces folds containing no controls at all. The symptom is an undefined ROC AUC and a
specificity of exactly 0.0 — which reads like a broken model but is a broken split.

Because every speaker here carries a single constant label, the correct unit of stratification is
the **speaker**. `train._subject_folds` stratifies the 32 speakers directly, guaranteeing controls
land in every fold. Three tests pin this down (`tests/test_modeling.py::TestSubjectFolds`),
including one asserting that every fold contains both classes.

The measured cost of ignoring speaker grouping is recorded in the artifact, for the shipped model
and for a high-capacity ensemble:

```
                   split by recording   split by speaker   inflation
random_forest                  0.958              0.759     +0.199
logreg_l1_C0.1  (shipped)      0.895              0.832     +0.063
```

That gap is the model recognising *who is speaking* rather than *whether they are ill*, and its
size depends on how much capacity the model has to memorise voices. Reporting a single number
would misrepresent the problem in one direction or the other depending on which model happened to
win selection.

The comparison also explains why the leak must be measured rather than assumed: selecting a model
on randomly-split data would have chosen `random_forest` *because* it leaks best, and reported
0.958.

---

## Threshold selection

`evaluate.threshold_for_recall` returns the **highest** threshold that still achieves the target
sensitivity — buying the required recall at the lowest available cost in false positives. If no
threshold reaches the target, it falls back to maximising Youden's J and the caller reports the
sensitivity actually achieved, so a shortfall is visible rather than silent.

The threshold is always tuned on **out-of-fold predictions over the training split**, never on the
evaluation split. Tuning on the test set would make the reported operating point an
upper bound rather than an estimate.

Risk bands derive from the tuned threshold rather than from round numbers:

```
low       p <  threshold
elevated  threshold ≤ p < threshold + (1 − threshold)/2
high      p ≥ threshold + (1 − threshold)/2
```

---

## Explanations

`modeling/explain.py` implements occlusion against a reference patient. For each feature, the
patient's value is replaced with the population reference (median for continuous, mode for
categorical) and the model re-scored; the shift in probability is that feature's contribution.

All occluded variants are built as one frame and scored in a **single batched `predict_proba`**
call rather than one call per feature — 22 features become one forward pass, not 22.

**Why not SHAP.** Exact Shapley values need 2²² coalitions for the Parkinson's feature set.
KernelSHAP's sampling approximation would add a heavy dependency plus a variance budget to explain,
for models this small.

**The limitation, stated in the API response.** Contributions do not sum to the predicted
probability. They are marginal effects measured one feature at a time, so correlated features each
receive credit for the same signal — and in this feature set `Jitter:DDP` is by construction
exactly three times `MDVP:RAP`. The response carries an `explanation_note` saying so, and the UI
is specified to display it.

A test pins the one property that must hold: explaining the reference patient itself yields all-zero
contributions.

---

## Runtime layering

```
api/main.py       HTTP concerns only: routing, status codes, CORS, OpenAPI
     │
service.py        validation, scoring, presentation copy — no FastAPI import
     │
registry.py       artifact loading, caching, format checking
     │
modeling/         training and explanation
```

`service.py` deliberately does not import FastAPI. Validation is unit-tested without a client, and
a future CLI or batch job would enforce identical rules by construction rather than by discipline.

**Artifact versioning.** Each artifact records `artifact_format`. `registry.py` refuses to load an
unrecognised version rather than silently mis-reading a changed layout — a stale `.joblib` against
new code fails loudly at startup instead of producing wrong predictions.

**Startup loading.** All three artifacts load during FastAPI's lifespan startup. A missing model
surfaces in the logs and in `/api/v1/health` immediately, not on a user's first prediction.

---

## Error handling

Validation failures return **422 with every offending field at once**, so a form highlights them
all in one round trip instead of revealing them one at a time:

```jsonc
{
  "error": "validation_failed",
  "detail": "One or more submitted values are missing or out of range.",
  "problems": [
    { "field": "Glucose", "code": "out_of_range", "minimum": 40, "maximum": 300,
      "message": "Plasma glucose must be between 40 and 300 mg/dL, got 1480." },
    { "field": "BMI", "code": "missing", "message": "Body mass index is required." }
  ]
}
```

Codes are stable and machine-readable: `missing`, `not_a_number`, `not_finite`, `out_of_range`,
`invalid_choice`, `not_an_integer`, `unknown_field`.

`UnknownCondition` subclasses `KeyError` specifically so the 404 handler can catch it without also
swallowing every unrelated `KeyError` raised by a genuine bug in the request path.

---

## Reproducibility

One seed (`config.RANDOM_SEED = 42`) governs every split, shuffle and stochastic estimator.
`make train` is deterministic.

CI enforces this rather than trusting it: a job retrains all three models from the raw CSVs into a
scratch directory and fails if the selected model, the threshold, or the ROC AUC differs from the
committed artifacts by more than 1e-6. A second step runs `model_card --check`, which fails if
`docs/MODEL_CARDS.md` disagrees with the metrics JSON.

The practical effect is that the numbers in the README, the model cards, and the artifacts cannot
drift apart without turning the build red.

---

## What is deliberately absent

- **No database.** The API is stateless; predictions are not persisted. See
  [USE_CASE.md](USE_CASE.md) on why this is a design choice.
- **No authentication.** There is no user data to protect and no per-user state. Adding auth for a
  demo would be theatre.
- **No model server (TorchServe, MLflow, BentoML).** Three scikit-learn pipelines totalling under
  1.5 MB load in milliseconds. A model server would add operational surface and buy nothing.
- **No deep learning.** With 195–768 rows, a linear model with proper calibration beats a neural
  network and can be explained.
