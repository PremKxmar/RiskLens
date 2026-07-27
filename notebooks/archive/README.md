# Archived notebooks

The three notebooks in this directory are the original exploratory work that started this
project. They are kept for provenance and are **not** part of the training pipeline — nothing in
`src/` imports them, and the shipped models are not produced by them.

The models actually served come from `python -m risklens.modeling.train`.

## What these notebooks do

Each follows the same shape: load a CSV, `train_test_split`, fit `svm.SVC(kernel='linear')`, print
`accuracy_score` on train and test, pickle the model.

## Why they were replaced

Reading them against the current pipeline is a reasonable summary of what the project became:

| In the notebooks | In `src/risklens/` |
|---|---|
| `pd.read_csv('/content/diabetes.csv')` — Colab paths, datasets not in the repo | `data/raw/` committed, `make data` re-fetches from canonical URLs and verifies row counts |
| Sentinel zeros used as real values | Converted to `NaN` and imputed inside the CV fold (`loaders.py`) |
| No feature scaling before an SVM | `StandardScaler` inside the `Pipeline`, fitted per fold |
| Parkinson's rows split at random | Split by speaker — the difference is 0.20 ROC AUC |
| Accuracy on a single split | ROC AUC, average precision, Brier, sensitivity, specificity, PPV, NPV; cross-validated |
| Hard 0/1 output | Calibrated probability with a threshold tuned for ≥85% sensitivity |
| One model, chosen by hand | A 15-pipeline hyperparameter grid cross-validated, best selected by ROC AUC |
| Metrics printed to a cell and lost | `models/*.metrics.json`, model cards generated from it, CI verifies both |

Anyone comparing the two should note that the notebooks' reported accuracy is not wrong
arithmetic — it is a correct calculation of a quantity that does not answer the question. That
distinction is most of the point of this repository.
