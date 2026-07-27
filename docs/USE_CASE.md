# Use case

## The short version

RiskLens is a **screening triage aid**. It answers one question: *given a queue of people and
limited capacity to test them, who should be looked at first?*

It does not answer "does this person have the disease". Nothing in this repository is capable of
answering that, and the system is deliberately built so that no part of its output can be mistaken
for an answer to it.

---

## The problem being solved

Confirmatory diagnostic tests are expensive, slow, invasive, or all three. A coronary angiogram
costs thousands, carries procedural risk, and needs a cath lab. An HbA1c test is cheap but needs a
lab visit the patient has to actually attend. A neurology appointment for suspected Parkinson's
carries months of waiting.

So there is always a queue, and the queue is usually served in the order people arrive rather than
in the order of who most needs it. A risk model that ranks the queue well converts capacity that
was being spent on low-risk people into capacity spent on high-risk ones. It does not need to be
right about any individual to do this — it only needs to rank better than arrival order, which is
a very low bar.

That framing dictates every design decision below.

---

## Three concrete deployments

### 1. Diabetes — screening-camp triage

**Setting.** A community health camp sees 300 walk-ins in a day and has 60 HbA1c test kits.

**Without a model.** Kits go to whoever asks first, or to whoever looks unwell. Both are close to
random with respect to actual risk.

**With RiskLens.** Each attendee's routine intake measurements — the eight fields already recorded
at registration — produce a risk score. The 60 kits go to the 60 highest scores.

**Why the threshold is tuned for sensitivity.** A false positive costs one test kit. A false
negative is an undiagnosed diabetic who goes home. Those are not symmetric, so the operating point
is chosen at ≥85% sensitivity and the resulting 58% specificity is accepted and documented.

**What must be true for this to work.** The model only needs to rank better than arrival order.
Its absolute probabilities are unreliable outside the Pima cohort; its *ordering* is more robust.
The UI accordingly leads with a band and a ranking position, not with a percentage in large type.

### 2. Coronary artery disease — pre-test probability before angiography

**Setting.** A cardiology clinic decides which patients with chest pain proceed to invasive
angiography.

**With RiskLens.** History, resting vitals and exercise stress-test results — all already
collected — produce a pre-test probability. A very low score is evidence toward managing the
patient non-invasively; a high score supports proceeding.

**The critical caveat, which the model states on every response.** Every patient in the Cleveland
training cohort had *already been referred for angiography*. They were, by construction, already
suspected of having disease. The model has never seen a low-risk general-population patient.
Applied to a walk-in clinic it will substantially overestimate risk. This is spectrum bias, and it
is the single most important thing to know about this model.

**Why explanations matter more here than anywhere else.** A cardiologist will not act on an
unexplained number. Being able to see that a score is driven by `oldpeak` and `ca` rather than by
age alone is what makes the output auditable rather than oracular.

### 3. Parkinson's — remote monitoring triage

**Setting.** A research cohort records a sustained vowel at home weekly. A neurologist cannot
review thousands of recordings.

**With RiskLens.** Acoustic features are extracted from each recording; the model flags those
whose profile is consistent with Parkinsonian dysphonia, and the neurologist reviews the flagged
subset.

**What its numbers actually say.** Speaker-grouped evaluation puts it at 0.822 ROC AUC. At the
shipped sensitivity-tuned threshold it catches 86% of affected speakers but clears only 56% of
healthy ones; at its balance point it reaches 94% specificity. For a triage filter feeding a
neurologist's review queue, the first column is the right trade — the cost of a false alarm is a
few minutes of review, and the cost of a miss is a missed diagnosis.

**Why the input mode differs.** The 22 features come out of voice-analysis software such as Praat,
not out of a clinician's judgement. The UI treats this condition as "load a measurement vector",
not as a form to fill in by hand — hand-entered values would fall outside the manifold the model
was fitted on and produce confident nonsense.

---

## Who uses it, and what they see

| Role | What they need | What the system gives them |
|---|---|---|
| **Screening nurse / health worker** | Who to test next | A band (low / elevated / high), a queue position, and the two or three inputs driving the score |
| **Clinician** | Whether to trust this score for this patient | Calibrated probability, threshold, full contribution breakdown, cohort limitations |
| **Data scientist / auditor** | Whether the model is sound | Model cards, leaderboard, ROC and calibration curves, the speaker-leakage measurement, reproducible training |

---

## Explicit non-goals

RiskLens deliberately does **not**:

- **Diagnose.** No output is a diagnosis, and the response wording is written to make that hard to
  misread. `positive_label` is "Findings consistent with coronary artery disease", never "You have
  heart disease".
- **Recommend treatment.** Guidance text says who to look at sooner. It never says what to do.
- **Store patient data.** The API is stateless. Nothing is written to disk, nothing is logged with
  identifiers, there is no database. This removes an entire class of compliance obligation, and it
  is a deliberate architectural choice rather than an omission.
- **Claim clinical validation.** These models are trained on three small public research datasets
  from the 1980s. They have never been prospectively validated and are not registered as medical
  devices in any jurisdiction.
- **Hide its weaknesses.** Specificity is reported next to sensitivity. The Brier score is compared
  against the base-rate baseline. The confusion matrix is printed in full.

---

## What would be needed to deploy this for real

Stating this plainly, because "we trained a model on Kaggle data" and "we deployed a clinical
decision support tool" are separated by a great deal of work:

1. **Local data.** Retraining on the actual population being screened. The Pima model in
   particular does not transfer.
2. **Prospective validation.** Running silently alongside existing practice, comparing predictions
   against outcomes, before anyone sees a score.
3. **Regulatory clearance.** Software intended to inform clinical decisions is a regulated medical
   device in most jurisdictions.
4. **Subgroup fairness analysis.** Performance measured separately across sex, age, and ethnicity.
   Two of these three models cannot support this — the Pima cohort is women only.
5. **Drift monitoring.** Input distributions move. A model calibrated in 1988 is not calibrated
   now.
6. **Clinical governance.** A named owner, an escalation path, and a documented procedure for
   what happens when the model is wrong.

Steps 1–6 are out of scope for this repository, which exists to demonstrate steps 0: building the
thing correctly and describing it accurately.

---

## Design consequences

Every choice below follows from the framing above rather than from taste.

| Decision | Consequence of the use case |
|---|---|
| Calibrated probabilities, not decision scores | Triage requires comparing patients against each other and against a threshold. Uncalibrated scores support neither. |
| Threshold tuned for ≥85% sensitivity, not 0.5 | Missed cases and false alarms have different costs in screening. |
| Limitations returned on every prediction | A caveat in a README is not read at the moment of use. One in the response body cannot be skipped by the UI. |
| Stateless API | No patient data at rest means no data-protection surface. |
| Feature registry drives the UI | Clinical ranges are enforced identically in the form, the API, and training — they cannot drift apart. |
| Real dataset rows as examples | The Parkinson's vector cannot be plausibly hand-written; invented values would produce confident nonsense. |
| Explanations on every score | An unexplained number is not actionable to a clinician and not auditable to anyone. |
