"""Condition registry.

A "condition" bundles together everything that distinguishes one screening
model from another: its dataset, its feature set, the wording used to present a
result, and the clinical caveats that must travel with any score it produces.

The caveats are not decoration. Each of these models is trained on a small,
old, geographically narrow cohort, and a user interface that shows a percentage
without that context is actively misleading. The API returns these strings with
every prediction so the frontend cannot forget to display them.
"""

from __future__ import annotations

from dataclasses import dataclass

from .features import Feature, features_for


class UnknownCondition(KeyError):
    """Raised for a condition key that is not in the registry.

    A dedicated subclass rather than a bare ``KeyError`` so the API can map it
    to a 404 without also swallowing every unrelated ``KeyError`` raised by a
    genuine bug somewhere in the request path.
    """


@dataclass(frozen=True)
class Condition:
    key: str
    name: str
    short_name: str
    outcome: str
    dataset_name: str
    dataset_url: str
    dataset_citation: str
    cohort: str
    summary: str
    intended_use: str
    limitations: tuple[str, ...]
    positive_label: str
    negative_label: str
    input_mode: str  # "form" | "vector"
    icon: str

    @property
    def features(self) -> tuple[Feature, ...]:
        return features_for(self.key)

    def to_dict(self, include_features: bool = True) -> dict:
        payload = {
            "key": self.key,
            "name": self.name,
            "short_name": self.short_name,
            "outcome": self.outcome,
            "dataset": {
                "name": self.dataset_name,
                "url": self.dataset_url,
                "citation": self.dataset_citation,
                "cohort": self.cohort,
            },
            "summary": self.summary,
            "intended_use": self.intended_use,
            "limitations": list(self.limitations),
            "positive_label": self.positive_label,
            "negative_label": self.negative_label,
            "input_mode": self.input_mode,
            "icon": self.icon,
        }
        if include_features:
            payload["features"] = [f.to_dict() for f in self.features]
        return payload


DIABETES = Condition(
    key="diabetes",
    name="Type 2 diabetes risk",
    short_name="Diabetes",
    outcome="Onset of type 2 diabetes within five years of the recorded measurements.",
    dataset_name="Pima Indians Diabetes Database",
    dataset_url="https://www.openml.org/d/37",
    dataset_citation=(
        "Smith, J.W., Everhart, J.E., Dickson, W.C., Knowler, W.C., & Johannes, R.S. "
        "(1988). Using the ADAP learning algorithm to forecast the onset of diabetes "
        "mellitus. Proceedings of the Symposium on Computer Applications in Medical Care, 261-265."
    ),
    cohort="768 women of Pima Indian heritage, aged 21 and over, near Phoenix, Arizona.",
    summary=(
        "Estimates the probability that a patient develops type 2 diabetes, using eight "
        "routinely collected measurements from a standard oral glucose tolerance test workup."
    ),
    intended_use=(
        "Triage support for a screening clinic: rank walk-in patients so that the ones "
        "most likely to benefit from a confirmatory HbA1c test are seen first."
    ),
    limitations=(
        "The cohort is women of Pima Indian heritage only. Diabetes prevalence in this "
        "population is several times the US average, so absolute probabilities do not "
        "transfer to other groups even where the ranking might.",
        "No men are represented in the training data at all.",
        "The data was collected in the 1980s; diagnostic criteria for diabetes have "
        "changed since, most notably the 1997 lowering of the fasting glucose cut-point.",
        "Roughly half of all insulin readings and a third of skinfold readings are absent "
        "in the source data. The model imputes them, which widens uncertainty for patients "
        "whose own values are missing.",
    ),
    positive_label="Elevated risk of type 2 diabetes",
    negative_label="No elevated risk detected",
    input_mode="form",
    icon="droplet",
)

HEART = Condition(
    key="heart",
    name="Coronary artery disease risk",
    short_name="Heart disease",
    outcome="Angiographically confirmed narrowing of more than 50% in at least one major coronary vessel.",
    dataset_name="UCI Heart Disease (Cleveland)",
    dataset_url="https://archive.ics.uci.edu/dataset/45/heart+disease",
    dataset_citation=(
        "Janosi, A., Steinbrunn, W., Pfisterer, M., & Detrano, R. (1989). Heart Disease. "
        "UCI Machine Learning Repository. https://doi.org/10.24432/C52P4X"
    ),
    cohort="303 patients referred for coronary angiography at the Cleveland Clinic Foundation.",
    summary=(
        "Estimates the probability that a patient referred for cardiac evaluation has "
        "significant coronary artery disease, from history, resting vitals and exercise "
        "stress-test results."
    ),
    intended_use=(
        "Decision support ahead of invasive angiography: help a cardiologist quantify "
        "pre-test probability so low-risk patients can be spared a catheterisation."
    ),
    limitations=(
        "Every patient in this cohort was already referred for angiography, meaning they "
        "were already suspected of having disease. Applying the model to the general "
        "population will substantially overestimate risk - this is textbook spectrum bias.",
        "303 patients is a very small training set. Confidence intervals on every metric "
        "reported here are wide, and the test split contains roughly 60 patients.",
        "Six records have missing fluoroscopy or thallium-scan values, imputed during training.",
        "Collected in 1988 at a single US centre. Treatment, imaging quality and referral "
        "patterns have all changed since.",
    ),
    positive_label="Findings consistent with coronary artery disease",
    negative_label="No coronary artery disease indicated",
    input_mode="form",
    icon="heart",
)

PARKINSONS = Condition(
    key="parkinsons",
    name="Parkinson's disease voice screening",
    short_name="Parkinson's",
    outcome="Clinical diagnosis of Parkinson's disease.",
    dataset_name="Oxford Parkinson's Disease Detection Dataset",
    dataset_url="https://archive.ics.uci.edu/dataset/174/parkinsons",
    dataset_citation=(
        "Little, M., McSharry, P., Roberts, S., Costello, D., & Moroz, I. (2007). "
        "Exploiting nonlinear recurrence and fractal scaling properties for voice disorder "
        "detection. BioMedical Engineering OnLine, 6:23."
    ),
    cohort="195 sustained-vowel recordings from 31 people, 23 of them with Parkinson's disease.",
    summary=(
        "Screens for the dysphonia characteristic of Parkinson's disease from 22 acoustic "
        "measures extracted from a sustained vowel recording."
    ),
    intended_use=(
        "Remote monitoring research: flag voice recordings whose acoustic profile warrants "
        "a neurologist reviewing the patient, without requiring an in-person visit."
    ),
    limitations=(
        "The 195 recordings come from only 31 individuals, about six recordings each. "
        "Because the published train/test protocol splits by recording rather than by "
        "person, the same voice appears on both sides of the split and reported accuracy "
        "is optimistic. This project reports a grouped-by-patient score alongside the "
        "conventional one so the gap is visible.",
        "Only 8 of the 31 participants are healthy controls, so the healthy class is "
        "thinly represented.",
        "The acoustic features are sensitive to microphone, room acoustics and recording "
        "protocol. Values extracted with different software or hardware may not be comparable.",
        "Dysphonia is common to many conditions. A positive score is not specific to "
        "Parkinson's disease.",
    ),
    positive_label="Voice profile consistent with Parkinsonian dysphonia",
    negative_label="Voice profile within control range",
    input_mode="vector",
    icon="activity",
)


CONDITIONS: dict[str, Condition] = {c.key: c for c in (DIABETES, HEART, PARKINSONS)}


def get_condition(key: str) -> Condition:
    try:
        return CONDITIONS[key]
    except KeyError:
        raise UnknownCondition(f"Unknown condition {key!r}. Known: {sorted(CONDITIONS)}") from None


def all_conditions() -> list[Condition]:
    return list(CONDITIONS.values())
