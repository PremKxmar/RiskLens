# Google AI Studio prompt

Paste everything between the rulers into Google AI Studio (Build mode) to generate the RiskLens
frontend. It is written to produce a React + TypeScript + Tailwind app that talks to the FastAPI
backend in this repository.

**Before pasting:** start the API with `make serve` so you can point the generated app at
`http://localhost:8000`. The prompt tells the model to read the schema from the API rather than
hardcode it, so the UI stays correct as `features.py` changes.

---
---

I need a production-quality React + TypeScript single-page application called **RiskLens** — a
clinical risk screening interface. It is a frontend only; the backend already exists and its
contract is specified in full below. Do not invent endpoints or invent clinical fields.

## What the product is

RiskLens screens for three conditions using calibrated machine-learning models: **type 2
diabetes**, **coronary artery disease**, and **Parkinsonian dysphonia** (from voice measurements).

It is a **triage aid, not a diagnostic tool**. A clinician or health worker enters a patient's
existing measurements and gets back a calibrated probability, a risk band, and an explanation of
which inputs drove the score. The whole interface must make the "screening, not diagnosis"
distinction impossible to miss without being preachy or plastering warnings everywhere.

The intended user is a health worker at a screening camp deciding who to test next with limited
test kits, and a clinician deciding whether a patient needs an invasive confirmatory procedure.
They are competent and busy. Design for a professional tool, not a consumer wellness app.

## The single most important architectural rule

**The frontend contains no hardcoded clinical knowledge.** No field names, no units, no ranges,
no dropdown options, no help text. All of it is fetched from `GET /api/v1/conditions` at startup
and the forms are rendered from that response.

If I add a feature to the backend registry, this UI must display it with zero code changes. Build
a generic `DynamicForm` component driven by the feature schema. Treat any hardcoded clinical
string in a component as a bug.

## Backend API contract

Base URL from `import.meta.env.VITE_API_BASE_URL`, defaulting to `http://localhost:8000`.

### `GET /api/v1/conditions`

```jsonc
{
  "conditions": [
    {
      "key": "diabetes",
      "name": "Type 2 diabetes risk",
      "short_name": "Diabetes",
      "outcome": "Onset of type 2 diabetes within five years of the recorded measurements.",
      "summary": "Estimates the probability that a patient develops type 2 diabetes, using eight routinely collected measurements...",
      "intended_use": "Triage support for a screening clinic: rank walk-in patients so that the ones most likely to benefit from a confirmatory HbA1c test are seen first.",
      "limitations": [
        "The cohort is women of Pima Indian heritage only. Diabetes prevalence in this population is several times the US average...",
        "No men are represented in the training data at all.",
        "The data was collected in the 1980s; diagnostic criteria have changed since...",
        "Roughly half of all insulin readings and a third of skinfold readings are absent in the source data..."
      ],
      "dataset": {
        "name": "Pima Indians Diabetes Database",
        "url": "https://www.openml.org/d/37",
        "cohort": "768 women of Pima Indian heritage, aged 21 and over, near Phoenix, Arizona.",
        "citation": "Smith, J.W., Everhart, J.E., ... (1988)."
      },
      "positive_label": "Elevated risk of type 2 diabetes",
      "negative_label": "No elevated risk detected",
      "input_mode": "form",          // "form" | "vector"  — see below, this changes the whole UI
      "icon": "droplet",             // "droplet" | "heart" | "activity"
      "model_available": true,
      "features": [
        {
          "name": "Glucose",                  // send this key back in the predict payload
          "label": "Plasma glucose",          // display this
          "kind": "number",                   // "number" | "integer" | "categorical" | "binary"
          "unit": "mg/dL",                    // may be null
          "minimum": 40,
          "maximum": 300,
          "typical": 117,                     // prefill the form with this
          "decimals": 0,                      // display/step precision
          "group": "Blood work",              // section the form by this
          "description": "Plasma glucose concentration 2 hours into an oral glucose tolerance test.",
          "choices": []                       // non-empty for categorical/binary: [{value, label}]
        }
      ]
    }
  ],
  "disclaimer": "This is a research demonstration, not a medical device..."
}
```

Feature counts: diabetes 8, heart 13, parkinsons 22.

### `POST /api/v1/conditions/{key}/predict`

Request:
```json
{ "values": { "Glucose": 148, "BMI": 33.6, "...": "every feature is required" },
  "explain": true, "top_k": 6 }
```

Success (200):
```jsonc
{
  "condition": "diabetes",
  "condition_name": "Type 2 diabetes risk",
  "probability": 0.7688,              // calibrated, 0..1
  "percent": 76.9,
  "band": "high",                     // "low" | "elevated" | "high"
  "headline": "Elevated risk of type 2 diabetes",
  "guidance": "Score is well above the screening threshold...",
  "flagged": true,
  "threshold": 0.262,                 // the decision threshold, NOT 0.5
  "bands": { "elevated_from": 0.262, "high_from": 0.631 },
  "baseline_prevalence": 0.349,       // cohort positive rate — show the score against this
  "model": {
    "name": "logreg_interactions", "calibration": "isotonic",
    "trained_at": "2026-07-27T...", "evaluation_protocol": "held_out_test",
    "roc_auc": 0.826, "sensitivity": 0.833, "specificity": 0.60
  },
  "contributions": [                  // sorted by |delta| descending
    { "feature": "Glucose", "label": "Plasma glucose", "unit": "mg/dL",
      "value": 148, "reference_value": 116,
      "delta": 0.2578,                // signed change in probability
      "direction": "increases" }      // "increases" | "decreases" | "neutral"
  ],
  "explanation_note": "Contributions are measured one feature at a time against a population reference patient...",
  "limitations": ["..."],
  "disclaimer": "This is a research demonstration, not a medical device..."
}
```

Validation failure (422) — **every** bad field is reported at once:
```json
{ "error": "validation_failed",
  "detail": "One or more submitted values are missing or out of range.",
  "problems": [
    { "field": "Glucose", "code": "out_of_range", "minimum": 40, "maximum": 300,
      "message": "Plasma glucose must be between 40 and 300 mg/dL, got 1480." }
  ] }
```
Codes: `missing`, `not_a_number`, `not_finite`, `out_of_range`, `invalid_choice`,
`not_an_integer`, `unknown_field`. Map `problems[].field` onto the form input of the same
`feature.name` and show `message` inline beneath it. Never show a raw JSON error.

### `GET /api/v1/conditions/{key}/examples`

```json
[ { "label": "Clear negative", "actual_outcome": 0, "model_probability": 0.05,
    "values": { "Glucose": 99, "...": 0 }, "imputed_features": ["Insulin"] },
  { "label": "Borderline, scored above threshold", "actual_outcome": 1, "model_probability": 0.61,
    "values": {}, "imputed_features": [] } ]
```
Real records from the source dataset. Use them to populate a "Load an example" menu.

### `GET /api/v1/conditions/{key}/metrics`

```jsonc
{
  "selected_model": "logreg_interactions", "calibration_method": "isotonic",
  "n_rows": 768, "n_features": 8, "prevalence": 0.349, "threshold": 0.2537,
  "evaluation_protocol": "held_out_test",
  "leaderboard": { "logreg_interactions": { "mean_roc_auc": 0.845, "std_roc_auc": 0.052 }, "...": {} },   // 15 entries
  "evaluation": {
    "n_samples": 154, "roc_auc": 0.826, "average_precision": 0.663, "brier_score": 0.162,
    // the threshold RiskLens ships, tuned for sensitivity
    "operating_point": { "threshold": 0.2616, "sensitivity": 0.833, "specificity": 0.60, "precision": 0.526,
      "npv": 0.870, "accuracy": 0.68,
      "confusion_matrix": { "true_negative": 60, "false_positive": 40, "false_negative": 9, "true_positive": 45 } },
    // the SAME model at max Youden's J - show both, see the model page spec below
    "balanced_operating_point": { "threshold": 0.5089, "sensitivity": 0.648, "specificity": 0.85,
      "precision": 0.700, "npv": 0.817, "accuracy": 0.78, "confusion_matrix": { } },
    "roc_curve": [ { "fpr": 0.0, "tpr": 0.0 } ],
    "calibration": [ { "mean_predicted": 0.12, "observed_rate": 0.10, "count": 34, "bin_lower": 0.1, "bin_upper": 0.2 } ]
  },
  // present for parkinsons only; null for the other two
  "leakage_check": {
    "ungrouped_cv_roc_auc": 0.895, "grouped_cv_roc_auc": 0.832, "inflation": 0.063,   // shipped model
    "by_model": {
      "selected":      { "model": "logreg_l1_C0.1", "ungrouped_cv_roc_auc": 0.895, "grouped_cv_roc_auc": 0.832, "inflation": 0.063 },
      "random_forest": { "model": "random_forest",  "ungrouped_cv_roc_auc": 0.958, "grouped_cv_roc_auc": 0.759, "inflation": 0.199 }
    }
  }
}
```
Arrays are plot-ready — pass straight to a chart library, no reshaping.

### `GET /api/v1/health`

`{ "status": "ok", "version": "1.0.0", "models": { "diabetes": { "loaded": true } } }`

## Screens

### 1. Home

- Product name, one-sentence description, and the disclaimer as a **calm inline notice** — a
  bordered strip with an info icon, not a red alarm banner.
- Three condition cards from `GET /api/v1/conditions`: icon, `short_name`, `summary`, and a
  headline metric fetched from each condition's metrics (`ROC AUC 0.83`). Card is disabled with a
  "model unavailable" state when `model_available` is false.
- A short "How to read a score" section: calibrated probability, threshold tuned for sensitivity,
  screening not diagnosis. Three sentences, not an essay.

### 2. Assessment — `input_mode: "form"` (diabetes, heart)

- Left column, ~60% width: the form. **Group fields by `feature.group`** into sections with
  headings ("Blood work", "Vitals", "Cardiac tests", "Symptoms", "History", "General",
  "Anthropometry"). Two fields per row on desktop, one on mobile.
- Widget by `kind`:
  - `number` → number input with `unit` as a suffix inside the field, `step` from `decimals`,
    `min`/`max` from the schema. Add a subtle slider under the input for continuous values.
  - `integer` → number input, `step=1`.
  - `categorical` → segmented control if ≤4 choices, otherwise a select.
  - `binary` → a two-option toggle using the `choices` labels (usually "No" / "Yes").
- Every field shows `description` as help text — a tooltip on an info icon, or muted text beneath.
  Do not hide it entirely; these labels are not self-explanatory.
- Prefill every field with `typical`. The form must be immediately submittable.
- Validate against `minimum`/`maximum` client-side as the user types (inline, non-blocking), and
  still handle the 422 from the server as the authority.
- Header actions: **Load example** (dropdown from `/examples`, each item showing its `label` and
  actual outcome), **Reset to typical**, **Clear**.
- Sticky footer on the form with the primary "Calculate risk" button. Show a loading state on it.

### 3. Assessment — `input_mode: "vector"` (Parkinson's)

Same route, different input affordance. These 22 numbers come out of voice-analysis software like
Praat, not from a clinician's head. Lead with that, do not present a 22-field form as the primary
path.

- Primary: a **paste area** accepting comma-separated, tab-separated, or newline-separated numbers,
  plus JSON `{"MDVP:Fo(Hz)": 119.99, ...}`. Parse, map onto features **in schema order** for the
  positional formats, and show a preview table of parsed name → value with a per-row valid/invalid
  marker before submitting.
- Secondary: **Load example** from `/examples`, prominent here since it is the realistic entry
  point.
- Tertiary: a collapsible "Enter manually" panel with the full grouped form (groups: Frequency,
  Jitter, Shimmer, Noise, Nonlinear).
- If a pasted vector has the wrong length, say so precisely: "Expected 22 values, found 19."

### 4. Result

The most important screen. Get the hierarchy right.

- **Risk band as the headline**, not the percentage. Large `headline` text with a band chip
  (low / elevated / high). Band colours: low = calm green/teal, elevated = amber, high = deep
  red-orange. Never pure `#ff0000`.
- **A threshold gauge**, which is the signature component. A horizontal 0–100% track showing:
  - the patient's `probability` as a clear marker,
  - the `threshold` as a labelled vertical line ("Screening threshold 25%"),
  - the `bands.elevated_from` / `bands.high_from` boundaries as background band shading,
  - the `baseline_prevalence` as a second, subtler tick labelled "Cohort average 35%".
  This single component communicates that 0.5 is not the cutoff, which is the main thing users
  get wrong. Animate the marker into position on load.
- The percentage shown as supporting detail near the gauge, with the words "calibrated
  probability" — not as a giant hero number. A big bold "78%" reads as a diagnosis.
- `guidance` text in a card below.
- **Contributions chart**: a horizontal diverging bar chart, zero-centred, one bar per
  contribution, sorted by magnitude. Bars right/warm for `increases`, left/cool for `decreases`.
  Label each with `label`, and show `value` vs `reference_value` ("148 mg/dL vs typical 117").
  Directly beneath the chart, render `explanation_note` as muted text — do not omit it, it is the
  caveat that stops the chart being misread as additive.
- **Model details**, collapsed by default: `model.name`, `calibration`, `roc_auc`, `sensitivity`,
  `specificity`, `evaluation_protocol`, `trained_at`.
- **Limitations**, expanded by default, rendered as a list. These are long sentences; give them
  room. This is not fine print, and it must not be styled as fine print.
- Actions: "Adjust inputs" (back to the form with values preserved) and "Print / save as PDF"
  using a print stylesheet.

### 5. Model detail page (per condition)

Fed by `/metrics`. This is what makes the project credible to a technical reviewer.

- Header: condition name, selected model, dataset name with link, cohort description.
- Metric tiles: ROC AUC, average precision, Brier score, sensitivity, specificity, PPV, NPV. Each
  tile has a one-line plain-English gloss underneath ("Of patients who have the condition, the
  share the model flags").
- **ROC curve** from `evaluation.roc_curve`, with the diagonal chance line drawn for reference.
- **Calibration plot** from `evaluation.calibration`: `mean_predicted` on x, `observed_rate` on y,
  perfect-calibration diagonal, point size scaled by `count`. Caption: "A well-calibrated model
  sits near the diagonal — when it says 70%, about 70% of those patients have the condition."
- **Confusion matrix** as a 2×2 grid with counts and row percentages.
- **Two operating points, shown side by side.** This is important and easy to get wrong. Render
  `evaluation.operating_point` and `evaluation.balanced_operating_point` as two columns of the
  same table (sensitivity, specificity, precision, accuracy), with the shipped column marked as
  the one in use. Caption it: "The shipped threshold is tuned to catch cases, which costs false
  alarms. The balanced column is the same model judged where a missed case and a false alarm count
  equally." Without this, a reader sees 56% specificity and concludes the model is weak, when the
  same model reaches 94% at its balance point. Add a small marker on the ROC curve for each of the
  two operating points.
- **Model leaderboard** table from `leaderboard` (15 entries), sorted by `mean_roc_auc`, winner
  marked. Collapse to the top 5 with a "show all" toggle.
- **When `leakage_check` is present** (Parkinson's only), render it as a highlighted callout and
  make it visually prominent — it is the most interesting result in the project. Render
  `leakage_check.by_model` as a small table:

  | Model | Split by recording | Split by speaker | Inflation |
  |---|---|---|---|
  | `random_forest` | 0.958 | 0.759 | +0.199 |
  | `logreg_l1_C0.1` (shipped) | 0.895 | 0.832 | +0.063 |

  With the explanation: the 195 rows are ~6 recordings each from 32 speakers, so splitting at
  random lets a model identify the speaker and recall their diagnosis. Leakage severity scales
  with model capacity — a 500-tree forest memorises voices, an L1 linear model largely cannot.
  Do not render only a single pair of numbers; the comparison between model families is the point.
- Explain `evaluation_protocol` in plain words: `held_out_test` → "Scored once on a 20% split held
  out before any tuning." `pooled_grouped_cv` → "Pooled speaker-grouped cross-validation; too few
  control speakers exist for a single holdout."

## Visual design

- **Tone**: clinical, precise, calm. Think a well-built internal hospital tool or a good developer
  dashboard — Linear or Stripe rather than a health startup landing page. No gradients on
  everything, no glassmorphism, no emoji in the UI chrome, no stock photography of smiling doctors.
- **Type**: Inter or the system UI stack. Tabular numerals for all figures (`font-variant-numeric:
  tabular-nums`) so digits align in tables and gauges.
- **Colour**: neutral slate/zinc base. One accent (a deep teal or indigo) for interactive elements.
  Semantic colour reserved exclusively for risk bands, so colour always means risk and never
  decoration.
- **Accessibility is non-negotiable**: WCAG AA contrast throughout; never encode risk by colour
  alone — always pair the band colour with its text label and a distinct icon; full keyboard
  navigation; visible focus rings; `aria-invalid` and `aria-describedby` wiring errors to their
  inputs; the result announced via an `aria-live="polite"` region; every chart accompanied by an
  accessible table or a text summary.
- **Dark and light mode**, following `prefers-color-scheme` with a manual toggle that persists to
  `localStorage`. Risk-band colours must be re-tuned for dark mode, not merely inverted.
- **Responsive** from 360px up. On mobile the assessment form is single-column and the result
  gauge stacks above the contributions chart.
- **Motion**: subtle and fast (150–250ms). The gauge marker animates to position; the result card
  fades in. Respect `prefers-reduced-motion` and disable animation when set.

## Technical requirements

- **Vite + React 18 + TypeScript**, strict mode. No `any` in the API layer.
- **Tailwind CSS**. Small headless components (Radix or hand-rolled); do not pull in a heavy
  component kit.
- **Charts**: Recharts, or hand-written SVG. Do not add D3 for three chart types.
- **Routing**: React Router — `/`, `/assess/:condition`, `/result/:condition`, `/model/:condition`.
- **Data fetching**: TanStack Query, or a small typed `useApi` hook. Cache the conditions response
  for the session; it is static.
- **Types**: a single `src/types/api.ts` with interfaces matching every response above, and a
  single `src/lib/api.ts` holding every fetch call. No `fetch` in components.
- **States**: every screen handles loading (skeletons, not spinners where layout is predictable),
  error (with a retry), and empty. If `/health` reports a model as not loaded, show a clear
  "This model is not available" state rather than letting the request fail.
- **`.env.example`** with `VITE_API_BASE_URL=http://localhost:8000`.
- **README.md** covering install, dev server, and pointing the app at the API.

## Explicit non-requirements

Do not build: authentication, user accounts, patient records, a database, a results history, chat
or AI assistant features, a landing page with marketing copy, or a settings page beyond the theme
toggle. The app is stateless by design — nothing is persisted server-side, and that is a deliberate
privacy property, not a gap to fill.

## Copy rules

These matter as much as the layout:

- Never render the words "diagnosis", "diagnosed", "you have", or "test result" in reference to the
  model's output. Use the `headline` and `guidance` strings the API returns.
- Always show `disclaimer` on the result screen and on the home screen.
- Never present a probability without the threshold it is being compared against.
- Never display `limitations` collapsed on the result screen.
- Never round a probability to a whole number in a way that implies false precision — one decimal
  place, and the word "approximately" in any prose reference.

## Deliverable

A complete, runnable Vite project: `package.json`, `tsconfig.json`, `tailwind.config.js`,
`index.html`, `src/` with components/pages/lib/types, `.env.example`, and `README.md`. It must run
with `npm install && npm run dev` and work against the API at `http://localhost:8000`.

Start with the API types and the `DynamicForm` component, since everything else depends on them.
