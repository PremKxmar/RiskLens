"""Feature registry.

This module is the single source of truth for every input the models accept.
Everything downstream is derived from it:

* the training pipelines read the column order and the imputation rules,
* the API derives its request validation from the ranges,
* ``GET /api/v1/conditions`` serialises it so the web UI can build its forms
  without hardcoding a single field.

Adding a feature here is the only edit needed to make it appear in the API
schema, the form UI, and the model input vector.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal, Optional

FeatureKind = Literal["number", "integer", "categorical", "binary"]


@dataclass(frozen=True)
class Choice:
    """One option of a categorical feature."""

    value: int
    label: str


@dataclass(frozen=True)
class Feature:
    """A single model input.

    Attributes:
        name: Column name as it appears in the training data.
        label: Human-readable name for the UI.
        kind: Widget/validation type.
        unit: Physical unit, if any. Shown next to the input.
        minimum: Lowest value accepted by the API.
        maximum: Highest value accepted by the API.
        typical: A plausible mid-range value, used to prefill forms and as the
            reference value for explanations when no dataset median is known.
        description: One-line clinical meaning, surfaced as UI help text.
        choices: Allowed values for categorical/binary features.
        zero_is_missing: True for columns where the source dataset encodes
            "not recorded" as 0. Those zeros are converted to NaN before
            training and imputed inside the pipeline.
        group: Optional UI grouping label, used to section long forms.
        decimals: Display precision hint for the UI.
    """

    name: str
    label: str
    kind: FeatureKind
    minimum: float
    maximum: float
    typical: float
    description: str
    unit: Optional[str] = None
    choices: tuple[Choice, ...] = ()
    zero_is_missing: bool = False
    group: str = "General"
    decimals: int = 2

    def to_dict(self) -> dict:
        return {
            "name": self.name,
            "label": self.label,
            "kind": self.kind,
            "unit": self.unit,
            "minimum": self.minimum,
            "maximum": self.maximum,
            "typical": self.typical,
            "description": self.description,
            "group": self.group,
            "decimals": self.decimals,
            "choices": [{"value": c.value, "label": c.label} for c in self.choices],
        }


# --------------------------------------------------------------------------
# Diabetes - Pima Indians Diabetes Database (768 records, 8 features)
# --------------------------------------------------------------------------
# Note on `zero_is_missing`: this dataset famously encodes missing measurements
# as 0. A blood pressure of 0 mm Hg or a BMI of 0 is not a low reading, it is an
# absent one. 48% of Insulin values and 30% of SkinThickness values are zeros.
# Training on them as literal values - as most tutorials do - teaches the model
# that "no measurement" is a strong signal, which does not transfer to real use.

DIABETES_FEATURES: tuple[Feature, ...] = (
    Feature(
        name="Pregnancies",
        label="Pregnancies",
        kind="integer",
        unit="count",
        minimum=0,
        maximum=20,
        typical=3,
        decimals=0,
        group="History",
        description="Number of times pregnant.",
    ),
    Feature(
        name="Glucose",
        label="Plasma glucose",
        kind="number",
        unit="mg/dL",
        minimum=40,
        maximum=300,
        typical=117,
        decimals=0,
        group="Blood work",
        zero_is_missing=True,
        description="Plasma glucose concentration 2 hours into an oral glucose tolerance test.",
    ),
    Feature(
        name="BloodPressure",
        label="Diastolic blood pressure",
        kind="number",
        unit="mm Hg",
        minimum=30,
        maximum=140,
        typical=72,
        decimals=0,
        group="Vitals",
        zero_is_missing=True,
        description="Resting diastolic blood pressure.",
    ),
    Feature(
        name="SkinThickness",
        label="Triceps skinfold thickness",
        kind="number",
        unit="mm",
        minimum=5,
        maximum=100,
        typical=23,
        decimals=0,
        group="Anthropometry",
        zero_is_missing=True,
        description="Triceps skin fold thickness, a proxy for subcutaneous body fat.",
    ),
    Feature(
        name="Insulin",
        label="Serum insulin",
        kind="number",
        unit="mu U/mL",
        minimum=10,
        maximum=900,
        typical=125,
        decimals=0,
        group="Blood work",
        zero_is_missing=True,
        description="2-hour serum insulin.",
    ),
    Feature(
        name="BMI",
        label="Body mass index",
        kind="number",
        unit="kg/m2",
        minimum=12,
        maximum=70,
        typical=32.0,
        decimals=1,
        group="Anthropometry",
        zero_is_missing=True,
        description="Weight in kg divided by height in metres squared.",
    ),
    Feature(
        name="DiabetesPedigreeFunction",
        label="Diabetes pedigree function",
        kind="number",
        unit=None,
        minimum=0.05,
        maximum=2.5,
        typical=0.37,
        decimals=3,
        group="History",
        description="Score summarising diabetes history in relatives and their genetic relation to the patient.",
    ),
    Feature(
        name="Age",
        label="Age",
        kind="integer",
        unit="years",
        minimum=18,
        maximum=100,
        typical=29,
        decimals=0,
        group="General",
        description="Age of the patient.",
    ),
)


# --------------------------------------------------------------------------
# Heart disease - UCI Cleveland (303 records, 13 features)
# --------------------------------------------------------------------------
# Values here are the re-encoded (0-indexed) form produced by
# `risklens.data.loaders.load_heart`, not the raw UCI codes.

HEART_FEATURES: tuple[Feature, ...] = (
    Feature(
        name="age",
        label="Age",
        kind="integer",
        unit="years",
        minimum=18,
        maximum=100,
        typical=54,
        decimals=0,
        group="General",
        description="Age of the patient.",
    ),
    Feature(
        name="sex",
        label="Sex",
        kind="categorical",
        minimum=0,
        maximum=1,
        typical=1,
        decimals=0,
        group="General",
        choices=(Choice(0, "Female"), Choice(1, "Male")),
        description="Biological sex as recorded in the source study.",
    ),
    Feature(
        name="cp",
        label="Chest pain type",
        kind="categorical",
        minimum=0,
        maximum=3,
        typical=3,
        decimals=0,
        group="Symptoms",
        choices=(
            Choice(0, "Typical angina"),
            Choice(1, "Atypical angina"),
            Choice(2, "Non-anginal pain"),
            Choice(3, "Asymptomatic"),
        ),
        description="Character of reported chest pain. 'Asymptomatic' is the most common presentation in confirmed disease.",
    ),
    Feature(
        name="trestbps",
        label="Resting blood pressure",
        kind="number",
        unit="mm Hg",
        minimum=80,
        maximum=220,
        typical=130,
        decimals=0,
        group="Vitals",
        description="Resting systolic blood pressure on admission.",
    ),
    Feature(
        name="chol",
        label="Serum cholesterol",
        kind="number",
        unit="mg/dL",
        minimum=100,
        maximum=600,
        typical=240,
        decimals=0,
        group="Blood work",
        description="Total serum cholesterol.",
    ),
    Feature(
        name="fbs",
        label="Fasting blood sugar > 120 mg/dL",
        kind="binary",
        minimum=0,
        maximum=1,
        typical=0,
        decimals=0,
        group="Blood work",
        choices=(Choice(0, "No"), Choice(1, "Yes")),
        description="Whether fasting blood sugar exceeds 120 mg/dL.",
    ),
    Feature(
        name="restecg",
        label="Resting ECG",
        kind="categorical",
        minimum=0,
        maximum=2,
        typical=0,
        decimals=0,
        group="Cardiac tests",
        choices=(
            Choice(0, "Normal"),
            Choice(1, "ST-T wave abnormality"),
            Choice(2, "Probable left ventricular hypertrophy"),
        ),
        description="Resting electrocardiographic result.",
    ),
    Feature(
        name="thalach",
        label="Maximum heart rate achieved",
        kind="number",
        unit="bpm",
        minimum=60,
        maximum=220,
        typical=150,
        decimals=0,
        group="Cardiac tests",
        description="Peak heart rate reached during exercise testing.",
    ),
    Feature(
        name="exang",
        label="Exercise-induced angina",
        kind="binary",
        minimum=0,
        maximum=1,
        typical=0,
        decimals=0,
        group="Symptoms",
        choices=(Choice(0, "No"), Choice(1, "Yes")),
        description="Whether exercise brought on angina.",
    ),
    Feature(
        name="oldpeak",
        label="ST depression (oldpeak)",
        kind="number",
        unit="mm",
        minimum=0,
        maximum=7,
        typical=0.8,
        decimals=1,
        group="Cardiac tests",
        description="ST segment depression induced by exercise relative to rest.",
    ),
    Feature(
        name="slope",
        label="Slope of peak exercise ST segment",
        kind="categorical",
        minimum=0,
        maximum=2,
        typical=1,
        decimals=0,
        group="Cardiac tests",
        choices=(Choice(0, "Upsloping"), Choice(1, "Flat"), Choice(2, "Downsloping")),
        description="Shape of the ST segment at peak exercise.",
    ),
    Feature(
        name="ca",
        label="Major vessels coloured by fluoroscopy",
        kind="categorical",
        minimum=0,
        maximum=3,
        typical=0,
        decimals=0,
        group="Cardiac tests",
        choices=(Choice(0, "0"), Choice(1, "1"), Choice(2, "2"), Choice(3, "3")),
        description="Number of major vessels showing calcification under fluoroscopy.",
    ),
    Feature(
        name="thal",
        label="Thalassemia / perfusion scan",
        kind="categorical",
        minimum=0,
        maximum=2,
        typical=0,
        decimals=0,
        group="Cardiac tests",
        choices=(
            Choice(0, "Normal"),
            Choice(1, "Fixed defect"),
            Choice(2, "Reversible defect"),
        ),
        description="Result of the thallium stress scan.",
    ),
)


# --------------------------------------------------------------------------
# Parkinson's - UCI Oxford Parkinson's Disease Detection (195 records, 22 features)
# --------------------------------------------------------------------------
# These are acoustic measures extracted from a sustained phonation recording.
# They are NOT values a clinician types in by hand - they come out of voice
# analysis software such as Praat. The UI therefore treats this condition as a
# "paste a measurement vector / load a sample" flow rather than a form.


def _voice(
    name: str,
    label: str,
    minimum: float,
    maximum: float,
    typical: float,
    description: str,
    group: str,
    decimals: int = 5,
) -> Feature:
    return Feature(
        name=name,
        label=label,
        kind="number",
        minimum=minimum,
        maximum=maximum,
        typical=typical,
        description=description,
        group=group,
        decimals=decimals,
    )


# fmt: off
# This is a table. Keeping one feature per two lines makes the 22 acoustic
# measures scannable as a block; letting the formatter expand each call to eight
# lines would turn it into 180 lines of unreadable vertical noise.
PARKINSONS_FEATURES: tuple[Feature, ...] = (
    _voice("MDVP:Fo(Hz)", "Average vocal fundamental frequency", 80, 270, 154.0,
           "Mean fundamental frequency of the sustained vowel.", "Frequency", 3),
    _voice("MDVP:Fhi(Hz)", "Maximum vocal fundamental frequency", 100, 600, 197.0,
           "Highest fundamental frequency in the recording.", "Frequency", 3),
    _voice("MDVP:Flo(Hz)", "Minimum vocal fundamental frequency", 60, 250, 116.0,
           "Lowest fundamental frequency in the recording.", "Frequency", 3),
    _voice("MDVP:Jitter(%)", "Jitter (percent)", 0.0, 0.04, 0.0062,
           "Cycle-to-cycle variation in fundamental frequency, as a percentage.", "Jitter"),
    _voice("MDVP:Jitter(Abs)", "Jitter (absolute)", 0.0, 0.0003, 0.000044,
           "Absolute cycle-to-cycle frequency variation, in seconds.", "Jitter", 6),
    _voice("MDVP:RAP", "Relative amplitude perturbation", 0.0, 0.03, 0.0033,
           "Average absolute difference between a period and its two neighbours.", "Jitter"),
    _voice("MDVP:PPQ", "Five-point period perturbation quotient", 0.0, 0.02, 0.0034,
           "Period perturbation measured over a five-period window.", "Jitter"),
    _voice("Jitter:DDP", "Jitter DDP", 0.0, 0.07, 0.0099,
           "Average absolute difference of differences between consecutive periods.", "Jitter"),
    _voice("MDVP:Shimmer", "Shimmer", 0.0, 0.2, 0.0297,
           "Cycle-to-cycle variation in amplitude.", "Shimmer", 4),
    _voice("MDVP:Shimmer(dB)", "Shimmer (dB)", 0.0, 2.0, 0.282,
           "Amplitude variation expressed in decibels.", "Shimmer", 3),
    _voice("Shimmer:APQ3", "Three-point amplitude perturbation quotient", 0.0, 0.1, 0.0157,
           "Amplitude perturbation over a three-period window.", "Shimmer"),
    _voice("Shimmer:APQ5", "Five-point amplitude perturbation quotient", 0.0, 0.12, 0.0179,
           "Amplitude perturbation over a five-period window.", "Shimmer"),
    _voice("MDVP:APQ", "Eleven-point amplitude perturbation quotient", 0.0, 0.15, 0.0241,
           "Amplitude perturbation over an eleven-period window.", "Shimmer"),
    _voice("Shimmer:DDA", "Shimmer DDA", 0.0, 0.3, 0.0470,
           "Average absolute difference between consecutive amplitude differences.", "Shimmer"),
    _voice("NHR", "Noise-to-harmonics ratio", 0.0, 0.35, 0.0248,
           "Ratio of noise energy to harmonic (tonal) energy in the voice.", "Noise", 5),
    _voice("HNR", "Harmonics-to-noise ratio", 5.0, 35.0, 21.9,
           "Ratio of harmonic to noise energy. Lower values indicate a breathier voice.", "Noise", 3),
    _voice("RPDE", "Recurrence period density entropy", 0.0, 1.0, 0.4985,
           "Nonlinear measure of how reliably the voice returns to a repeating cycle.", "Nonlinear", 6),
    _voice("DFA", "Detrended fluctuation analysis", 0.5, 1.0, 0.7181,
           "Signal fractal scaling exponent, capturing turbulent noise in the vocal folds.", "Nonlinear", 6),
    _voice("spread1", "Nonlinear frequency variation (spread1)", -8.0, -2.0, -5.68,
           "Nonlinear measure of fundamental frequency variation.", "Nonlinear", 6),
    _voice("spread2", "Nonlinear frequency variation (spread2)", 0.0, 0.5, 0.2265,
           "Second nonlinear measure of fundamental frequency variation.", "Nonlinear", 6),
    _voice("D2", "Correlation dimension", 1.0, 4.0, 2.382,
           "Nonlinear dynamical complexity of the voice signal.", "Nonlinear", 6),
    _voice("PPE", "Pitch period entropy", 0.0, 0.6, 0.2066,
           "Entropy of the pitch period, robust to healthy pitch variation.", "Nonlinear", 6),
)
# fmt: on


FEATURE_SETS: dict[str, tuple[Feature, ...]] = {
    "diabetes": DIABETES_FEATURES,
    "heart": HEART_FEATURES,
    "parkinsons": PARKINSONS_FEATURES,
}


def feature_names(condition: str) -> list[str]:
    """Column order the model was trained on. Never reorder this casually."""
    return [f.name for f in FEATURE_SETS[condition]]


def features_for(condition: str) -> tuple[Feature, ...]:
    try:
        return FEATURE_SETS[condition]
    except KeyError:
        raise KeyError(f"Unknown condition {condition!r}. Known: {sorted(FEATURE_SETS)}") from None


def zero_missing_columns(condition: str) -> list[str]:
    """Columns where a literal 0 means 'not measured'."""
    return [f.name for f in FEATURE_SETS[condition] if f.zero_is_missing]
