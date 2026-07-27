"""Candidate model pipelines.

Every candidate is a full ``Pipeline`` starting from raw feature columns, not a
bare estimator. That is deliberate: imputation and scaling are fitted inside
each cross-validation fold, so no statistic from a validation fold ever leaks
into the model being scored. Handing a pre-scaled matrix to ``cross_val_score``
- the usual shortcut - quietly inflates every number it reports.

Scaling in particular is not optional here. The Parkinson's features span
``MDVP:Jitter(Abs)`` values around 1e-5 and ``MDVP:Fhi(Hz)`` values around 600,
seven orders of magnitude apart. An unscaled SVM or logistic regression is
dominated by whichever column happens to have the largest units.

The hyperparameter search is expressed as an explicit candidate grid rather
than a nested ``GridSearchCV``. Both search the same space; writing it out means
every configuration that was tried appears by name in the leaderboard, so the
model card shows what lost as well as what won.
"""

from __future__ import annotations

from sklearn.ensemble import (
    ExtraTreesClassifier,
    GradientBoostingClassifier,
    RandomForestClassifier,
)
from sklearn.impute import KNNImputer, SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import PolynomialFeatures, StandardScaler
from sklearn.svm import SVC

from ..config import RANDOM_SEED

# Above this many input columns, pairwise interaction expansion produces more
# features than the dataset has rows, so the interaction candidates are skipped.
# Parkinson's (22 features, 195 rows) would expand to 253 columns.
MAX_FEATURES_FOR_INTERACTIONS = 15


def _scaled(estimator, imputer=None) -> Pipeline:
    return Pipeline(
        [
            ("impute", imputer or SimpleImputer(strategy="median")),
            ("scale", StandardScaler()),
            ("model", estimator),
        ]
    )


def _unscaled(estimator, imputer=None) -> Pipeline:
    # Trees are invariant to monotone rescaling, so scaling only wastes time.
    return Pipeline(
        [
            ("impute", imputer or SimpleImputer(strategy="median")),
            ("model", estimator),
        ]
    )


def _interactions(estimator) -> Pipeline:
    """Scaled pipeline with pairwise interaction terms.

    Risk factors here are not independent: a high BMI matters differently at 25
    than at 60, and glucose interacts with insulin. A linear model cannot
    express that without being handed the products explicitly.
    """
    return Pipeline(
        [
            ("impute", SimpleImputer(strategy="median")),
            ("interact", PolynomialFeatures(degree=2, interaction_only=True, include_bias=False)),
            ("scale", StandardScaler()),
            ("model", estimator),
        ]
    )


def _logreg(**kwargs) -> LogisticRegression:
    params = {
        "max_iter": 5000,
        "class_weight": "balanced",
        "random_state": RANDOM_SEED,
    }
    params.update(kwargs)
    return LogisticRegression(**params)


def candidates(n_features: int | None = None) -> dict[str, Pipeline]:
    """The model family searched for every condition.

    ``class_weight="balanced"`` is set wherever the estimator supports it. All
    three datasets are imbalanced (35%, 46% and 75% positive), and for a
    screening tool a missed positive costs far more than a false alarm.

    Args:
        n_features: Number of input columns. When given, interaction candidates
            are only offered if the expansion stays smaller than the dataset.
            Omitted (the default) returns every candidate, which is what the
            tests use to check the grid is well-formed.
    """
    grid: dict[str, Pipeline] = {
        # --- linear, L2 --------------------------------------------------
        # C sweeps two orders of magnitude. Small datasets need heavier
        # regularisation than the sklearn default of C=1.0 usually provides.
        "logreg_C0.1": _scaled(_logreg(C=0.1)),
        "logreg_C1": _scaled(_logreg(C=1.0)),
        "logreg_C10": _scaled(_logreg(C=10.0)),
        # --- linear, L1 (sparse; drops redundant columns outright) --------
        # Relevant for Parkinson's, where Jitter:DDP is exactly 3x MDVP:RAP.
        "logreg_l1_C0.1": _scaled(_logreg(penalty="l1", solver="liblinear", C=0.1)),
        "logreg_l1_C1": _scaled(_logreg(penalty="l1", solver="liblinear", C=1.0)),
        # --- KNN imputation ----------------------------------------------
        # Half the Pima insulin column is missing. A median fill puts every one
        # of those patients at the same point; KNN borrows from patients with
        # similar profiles instead.
        "logreg_knn_impute": _scaled(_logreg(C=1.0), imputer=KNNImputer(n_neighbors=5)),
        # --- kernel SVM ---------------------------------------------------
        "svm_rbf_C1": _scaled(
            SVC(
                kernel="rbf",
                C=1.0,
                gamma="scale",
                probability=True,
                class_weight="balanced",
                random_state=RANDOM_SEED,
            )
        ),
        "svm_rbf_C10": _scaled(
            SVC(
                kernel="rbf",
                C=10.0,
                gamma="scale",
                probability=True,
                class_weight="balanced",
                random_state=RANDOM_SEED,
            )
        ),
        # --- ensembles ----------------------------------------------------
        "random_forest": _unscaled(
            RandomForestClassifier(
                n_estimators=500,
                min_samples_leaf=2,
                class_weight="balanced_subsample",
                n_jobs=-1,
                random_state=RANDOM_SEED,
            )
        ),
        "random_forest_deep": _unscaled(
            RandomForestClassifier(
                n_estimators=500,
                min_samples_leaf=1,
                max_features="sqrt",
                class_weight="balanced_subsample",
                n_jobs=-1,
                random_state=RANDOM_SEED,
            )
        ),
        "extra_trees": _unscaled(
            ExtraTreesClassifier(
                n_estimators=500,
                min_samples_leaf=2,
                class_weight="balanced",
                n_jobs=-1,
                random_state=RANDOM_SEED,
            )
        ),
        "gradient_boosting_shallow": _unscaled(
            GradientBoostingClassifier(
                n_estimators=200,
                learning_rate=0.05,
                max_depth=2,
                random_state=RANDOM_SEED,
            )
        ),
        "gradient_boosting_slow": _unscaled(
            GradientBoostingClassifier(
                n_estimators=400,
                learning_rate=0.02,
                max_depth=3,
                subsample=0.8,
                random_state=RANDOM_SEED,
            )
        ),
    }

    if n_features is None or n_features <= MAX_FEATURES_FOR_INTERACTIONS:
        grid["logreg_interactions"] = _interactions(_logreg(C=0.1))
        grid["logreg_interactions_l1"] = _interactions(
            _logreg(penalty="l1", solver="liblinear", C=0.1)
        )

    return grid
