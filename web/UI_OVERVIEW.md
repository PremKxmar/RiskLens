# RiskLens Frontend

RiskLens is a clinical risk screening single-page application built with React, TypeScript, and Tailwind CSS. It provides a triage interface for three calibrated clinical machine-learning models:
- **Type 2 Diabetes Risk** (Pima Indians Dataset)
- **Coronary Artery Disease Risk** (Cleveland Heart Disease Dataset)
- **Parkinsonian Dysphonia Risk** (Oxford Parkinson Voice Dataset)

## Architecture Principles

- **No Hardcoded Clinical Knowledge**: All feature definitions, units, ranges, groups, tooltips, dropdown options, and limitations are fetched dynamically from `GET /api/v1/conditions` at startup.
- **Triage Aid Notice**: The interface emphasizes "screening, not primary diagnosis" throughout with clear guidance, calibrated decision thresholds, and cohort limitations.
- **Zero-Dependency Hardcoding**: If new conditions or features are added to the backend API registry (`features.py`), RiskLens renders them dynamically without frontend code changes.

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Backend API Endpoint

The frontend reads the backend URL from `.env.example` or `.env`:

```env
VITE_API_BASE_URL=http://localhost:8000
```

Start your FastAPI backend service with `make serve` (running on `http://localhost:8000`).

### 3. Launch Development Server

```bash
npm run dev
```

The app will run on `http://localhost:3000`.

## Features & Screens

1. **Home (`/`)**: Displays all active screening conditions, summary metrics, and "How to read a score" guidance.
2. **Assessment (`/assess/:condition`)**:
   - `input_mode: "form"`: Schema-driven dynamic form grouped by parameters ("Blood work", "Vitals", "Cardiac tests", etc.) with sliders, unit suffixes, real-time client validation, and 422 inline server error handling.
   - `input_mode: "vector"`: Parkinson's 22-parameter vector paste area accepting CSV, TSV, space-delimited, newline-delimited, or JSON input with real-time mapping preview.
3. **Result (`/result/:condition`)**:
   - Signature horizontal threshold gauge comparing patient probability against screening decision thresholds and cohort average prevalence.
   - Diverging horizontal feature contribution bar chart showing signed risk impacts.
   - Clinical guidance, expanded cohort limitations, and print/export to PDF support.
4. **Model Metrics (`/model/:condition`)**:
   - Interactive ROC Curves and Calibration plots using Recharts.
   - 2x2 confusion matrix with row percentages.
   - Model leaderboard comparison.
   - High-visibility speaker overlap leakage check callout.
