# Dataset sources

All three datasets are public research datasets, committed under `data/raw/` because they total
under 100 KB and a clone should run offline. Provenance is executable rather than documentary:

```bash
make data          # re-fetch each file from its canonical URL and verify the row count
```

`risklens/data/download.py` refuses to overwrite a file whose row count does not match what is
expected, so an upstream change is caught rather than silently absorbed.

---

## `pima_diabetes.csv` — Pima Indians Diabetes Database

| | |
|---|---|
| Rows | 768 |
| Features | 8 |
| Positive rate | 34.9% |
| Fetched from | `https://raw.githubusercontent.com/plotly/datasets/master/diabetes.csv` |
| Canonical record | [OpenML dataset 37](https://www.openml.org/d/37) |
| Originally | National Institute of Diabetes and Digestive and Kidney Diseases |

**Citation.** Smith, J.W., Everhart, J.E., Dickson, W.C., Knowler, W.C., & Johannes, R.S. (1988).
Using the ADAP learning algorithm to forecast the onset of diabetes mellitus. *Proceedings of the
Symposium on Computer Applications in Medical Care*, 261–265.

**Cohort.** Women of Pima Indian heritage, aged 21 and over, near Phoenix, Arizona.

**Known data quality issue.** Missing measurements are encoded as `0`. Affected columns and their
missing rates:

| Column | Zeros | Share |
|---|---|---|
| `Insulin` | 374 | 48.7% |
| `SkinThickness` | 227 | 29.6% |
| `BloodPressure` | 35 | 4.6% |
| `BMI` | 11 | 1.4% |
| `Glucose` | 5 | 0.7% |

`Pregnancies` also contains zeros, but there they are genuine values and are preserved.
See `loaders.load_diabetes`.

---

## `heart_cleveland.csv` — UCI Heart Disease, Cleveland subset

| | |
|---|---|
| Rows | 303 |
| Features | 13 |
| Positive rate | 45.9% |
| Fetched from | `https://archive.ics.uci.edu/ml/machine-learning-databases/heart-disease/processed.cleveland.data` |
| Canonical record | [UCI dataset 45](https://archive.ics.uci.edu/dataset/45/heart+disease) |

**Citation.** Janosi, A., Steinbrunn, W., Pfisterer, M., & Detrano, R. (1989). Heart Disease.
UCI Machine Learning Repository. <https://doi.org/10.24432/C52P4X>

**Cohort.** Patients referred for coronary angiography at the Cleveland Clinic Foundation, 1988.

**Why the raw UCI file rather than a Kaggle CSV.** The widely circulated `heart.csv` is a
re-encoded copy whose transformation is undocumented, and several mirrors disagree with each other
on the `thal` and `cp` encodings. This project loads the authoritative `processed.cleveland.data`
and performs the re-encoding explicitly in `loaders.load_heart`:

| Source | Raw codes | Re-encoded |
|---|---|---|
| `cp` | 1 = typical angina … 4 = asymptomatic | 0–3 |
| `slope` | 1 = upsloping … 3 = downsloping | 0–2 |
| `thal` | 3 = normal, 6 = fixed defect, 7 = reversible defect | 0, 1, 2 |
| `num` (target) | 0–4, count of affected vessels | `num > 0` → binary |

**Missing values.** Six `?` entries across `ca` and `thal`, read as `NaN` and imputed inside the
pipeline.

**Spectrum bias.** Every patient was already referred for angiography and therefore already
suspected of disease. See [MODEL_CARDS.md](../docs/MODEL_CARDS.md).

---

## `parkinsons.csv` — Oxford Parkinson's Disease Detection Dataset

| | |
|---|---|
| Rows | 195 recordings |
| Subjects | 32 speakers (24 with Parkinson's, 8 controls) |
| Features | 22 acoustic measures |
| Positive rate | 75.4% of recordings |
| Fetched from | `https://archive.ics.uci.edu/ml/machine-learning-databases/parkinsons/parkinsons.data` |
| Canonical record | [UCI dataset 174](https://archive.ics.uci.edu/dataset/174/parkinsons) |

**Citation.** Little, M., McSharry, P., Roberts, S., Costello, D., & Moroz, I. (2007). Exploiting
nonlinear recurrence and fractal scaling properties for voice disorder detection. *BioMedical
Engineering OnLine*, 6:23.

**Cohort.** Sustained-vowel phonations recorded at the University of Oxford in collaboration with
the National Centre for Voice and Speech, Denver.

**The row count is not the sample size.** The `name` column encodes the speaker
(`phon_R01_S01_1` → subject `S01`), and each speaker contributed roughly six recordings.
`loaders.load_parkinsons` extracts this as a `groups` series, and every split in the training code
is speaker-grouped. Ignoring it inflates cross-validated ROC AUC by up to 0.20 — a random forest
scores 0.759 speaker-grouped against 0.958 split by recording.

**Feature scale.** Values span `MDVP:Jitter(Abs)` around 1e-5 to `MDVP:Fhi(Hz)` around 6e2 —
seven orders of magnitude. Standardisation is mandatory for the linear and kernel models, and is
applied inside the pipeline.

**Feature redundancy.** Several features are exact algebraic transforms of others
(`Jitter:DDP` = 3 × `MDVP:RAP`; `Shimmer:DDA` = 3 × `Shimmer:APQ3`). They are retained so the
feature set matches the published one, but this is why the occlusion explanations spread credit
across correlated features. See [ARCHITECTURE.md](../docs/ARCHITECTURE.md).

---

## Licensing

The UCI datasets are distributed under a
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) licence. The Pima dataset originates
with the NIDDK and is in wide public research use. Cite the original papers above in any derived
work. The code in this repository is MIT-licensed; that licence does not extend to the datasets.
