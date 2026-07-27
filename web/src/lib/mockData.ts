import {
  ConditionSchema,
  ExampleRecord,
  MetricsResponse,
  PredictRequest,
  PredictResponse,
  ValidationErrorResponse,
} from '../types/api';

export const MOCK_DISCLAIMER =
  'This is a research demonstration, not a medical device. It must not be used for primary diagnosis or direct clinical decision-making without independent medical verification.';

export const MOCK_CONDITIONS: ConditionSchema[] = [
  {
    key: 'diabetes',
    name: 'Type 2 diabetes risk',
    short_name: 'Diabetes',
    outcome:
      'Onset of type 2 diabetes within five years of the recorded measurements.',
    summary:
      'Estimates the probability that a patient develops type 2 diabetes, using eight routinely collected measurements including plasma glucose, BMI, age, and blood pressure.',
    intended_use:
      'Triage support for a screening clinic: rank walk-in patients so that the ones most likely to benefit from a confirmatory HbA1c test are seen first.',
    limitations: [
      'The cohort is women of Pima Indian heritage only. Diabetes prevalence in this population is several times the US average.',
      'No men are represented in the training data at all.',
      'The data was collected in the 1980s; diagnostic criteria have changed since.',
      'Roughly half of all insulin readings and a third of skinfold readings are absent in the source data and imputed.',
    ],
    dataset: {
      name: 'Pima Indians Diabetes Database',
      url: 'https://www.openml.org/d/37',
      cohort:
        '768 women of Pima Indian heritage, aged 21 and over, near Phoenix, Arizona.',
      citation:
        'Smith, J.W., Everhart, J.E., Dickson, W.C., Knowler, W.C., & Johannes, R.S. (1988). Using the ADAP learning algorithm to forecast the onset of diabetes mellitus.',
    },
    positive_label: 'Elevated risk of type 2 diabetes',
    negative_label: 'No elevated risk detected',
    input_mode: 'form',
    icon: 'droplet',
    model_available: true,
    features: [
      {
        name: 'Glucose',
        label: 'Plasma glucose',
        kind: 'number',
        unit: 'mg/dL',
        minimum: 40,
        maximum: 300,
        typical: 117,
        decimals: 0,
        group: 'Blood work',
        description:
          'Plasma glucose concentration 2 hours into an oral glucose tolerance test.',
        choices: [],
      },
      {
        name: 'Insulin',
        label: '2-Hour serum insulin',
        kind: 'number',
        unit: 'mu U/ml',
        minimum: 0,
        maximum: 846,
        typical: 80,
        decimals: 0,
        group: 'Blood work',
        description: '2-Hour serum insulin levels measured during glucose tolerance testing.',
        choices: [],
      },
      {
        name: 'BloodPressure',
        label: 'Diastolic blood pressure',
        kind: 'number',
        unit: 'mmHg',
        minimum: 30,
        maximum: 140,
        typical: 72,
        decimals: 0,
        group: 'Vitals',
        description: 'Diastolic blood pressure reading taken in a resting state.',
        choices: [],
      },
      {
        name: 'BMI',
        label: 'Body mass index',
        kind: 'number',
        unit: 'kg/m²',
        minimum: 15.0,
        maximum: 60.0,
        typical: 32.0,
        decimals: 1,
        group: 'Anthropometry',
        description: 'Weight in kilograms divided by height in meters squared.',
        choices: [],
      },
      {
        name: 'SkinThickness',
        label: 'Triceps skin fold thickness',
        kind: 'number',
        unit: 'mm',
        minimum: 0,
        maximum: 99,
        typical: 23,
        decimals: 0,
        group: 'Anthropometry',
        description: 'Triceps skin fold thickness measurement used to estimate body fat.',
        choices: [],
      },
      {
        name: 'DiabetesPedigreeFunction',
        label: 'Diabetes pedigree function',
        kind: 'number',
        unit: null,
        minimum: 0.078,
        maximum: 2.42,
        typical: 0.372,
        decimals: 3,
        group: 'History',
        description:
          'A score based on family history of diabetes that estimates genetic influence.',
        choices: [],
      },
      {
        name: 'Age',
        label: 'Age',
        kind: 'integer',
        unit: 'years',
        minimum: 21,
        maximum: 90,
        typical: 33,
        decimals: 0,
        group: 'General',
        description: 'Patient age at time of evaluation (years).',
        choices: [],
      },
      {
        name: 'Pregnancies',
        label: 'Pregnancies',
        kind: 'integer',
        unit: 'count',
        minimum: 0,
        maximum: 17,
        typical: 3,
        decimals: 0,
        group: 'General',
        description: 'Total number of pregnancies recorded for the patient.',
        choices: [],
      },
    ],
  },
  {
    key: 'heart',
    name: 'Coronary artery disease risk',
    short_name: 'Heart disease',
    outcome:
      'Presence of significant coronary artery narrowing (>50% diameter stenosis).',
    summary:
      'Estimates likelihood of coronary artery disease using 13 clinical features including resting blood pressure, cholesterol, exercise test parameters, and fluoroscopy.',
    intended_use:
      'Clinical decision aid: support decisions on whether a patient requires immediate invasive coronary angiography or further non-invasive outpatient evaluation.',
    limitations: [
      'Data derived from Cleveland Clinic patients admitted for cardiac evaluation; higher baseline risk than general community.',
      'Slightly skewed toward male demographic (approx. 67% male).',
      'Does not incorporate modern hs-CRP or advanced coronary calcium scoring.',
    ],
    dataset: {
      name: 'Cleveland Heart Disease Database',
      url: 'https://archive.ics.uci.edu/ml/datasets/heart+disease',
      cohort:
        '303 patients evaluated at the Cleveland Clinic Foundation for suspected coronary artery disease.',
      citation:
        'Detrano, R., Janosi, A., Steinbrunn, W., et al. (1989). International application of a new probability algorithm for the diagnosis of coronary artery disease.',
    },
    positive_label: 'Elevated risk of coronary artery disease',
    negative_label: 'No elevated risk detected',
    input_mode: 'form',
    icon: 'heart',
    model_available: true,
    features: [
      {
        name: 'RestingBP',
        label: 'Resting blood pressure',
        kind: 'number',
        unit: 'mmHg',
        minimum: 90,
        maximum: 200,
        typical: 130,
        decimals: 0,
        group: 'Vitals',
        description: 'Resting blood pressure on admission to the hospital.',
        choices: [],
      },
      {
        name: 'Cholesterol',
        label: 'Serum cholesterol',
        kind: 'number',
        unit: 'mg/dL',
        minimum: 100,
        maximum: 600,
        typical: 240,
        decimals: 0,
        group: 'Blood work',
        description: 'Serum cholesterol level in mg/dL.',
        choices: [],
      },
      {
        name: 'FastingBS',
        label: 'Fasting blood sugar > 120 mg/dL',
        kind: 'binary',
        unit: null,
        minimum: 0,
        maximum: 1,
        typical: 0,
        decimals: 0,
        group: 'Blood work',
        description: 'Fasting blood sugar exceeding 120 mg/dL (1 = True; 0 = False).',
        choices: [
          { value: 0, label: 'No (≤120 mg/dL)' },
          { value: 1, label: 'Yes (>120 mg/dL)' },
        ],
      },
      {
        name: 'RestingECG',
        label: 'Resting ECG results',
        kind: 'categorical',
        unit: null,
        minimum: 0,
        maximum: 2,
        typical: 0,
        decimals: 0,
        group: 'Cardiac tests',
        description: 'Resting electrocardiographic results.',
        choices: [
          { value: 0, label: 'Normal' },
          { value: 1, label: 'ST-T wave abnormality' },
          { value: 2, label: 'Left ventricular hypertrophy' },
        ],
      },
      {
        name: 'MaxHR',
        label: 'Maximum heart rate',
        kind: 'number',
        unit: 'bpm',
        minimum: 60,
        maximum: 220,
        typical: 150,
        decimals: 0,
        group: 'Cardiac tests',
        description: 'Maximum heart rate achieved during exercise stress testing.',
        choices: [],
      },
      {
        name: 'ExerciseAngina',
        label: 'Exercise-induced angina',
        kind: 'binary',
        unit: null,
        minimum: 0,
        maximum: 1,
        typical: 0,
        decimals: 0,
        group: 'Symptoms',
        description: 'Occurrence of angina symptoms induced by physical exercise.',
        choices: [
          { value: 0, label: 'No' },
          { value: 1, label: 'Yes' },
        ],
      },
      {
        name: 'Oldpeak',
        label: 'ST depression (Oldpeak)',
        kind: 'number',
        unit: 'mm',
        minimum: 0.0,
        maximum: 6.2,
        typical: 1.0,
        decimals: 1,
        group: 'Cardiac tests',
        description: 'ST depression induced by exercise relative to rest.',
        choices: [],
      },
      {
        name: 'ST_Slope',
        label: 'Slope of peak exercise ST',
        kind: 'categorical',
        unit: null,
        minimum: 1,
        maximum: 3,
        typical: 1,
        decimals: 0,
        group: 'Cardiac tests',
        description: 'The slope of the peak exercise ST segment.',
        choices: [
          { value: 1, label: 'Upsloping' },
          { value: 2, label: 'Flat' },
          { value: 3, label: 'Downsloping' },
        ],
      },
      {
        name: 'Ca',
        label: 'Major vessels fluoroscopy',
        kind: 'integer',
        unit: 'vessels',
        minimum: 0,
        maximum: 4,
        typical: 0,
        decimals: 0,
        group: 'Cardiac tests',
        description: 'Number of major vessels (0-3) colored by fluoroscopy.',
        choices: [],
      },
      {
        name: 'Thal',
        label: 'Thalassemia status',
        kind: 'categorical',
        unit: null,
        minimum: 3,
        maximum: 7,
        typical: 3,
        decimals: 0,
        group: 'Cardiac tests',
        description: 'Nuclear stress test perfusion defect classification.',
        choices: [
          { value: 3, label: 'Normal' },
          { value: 6, label: 'Fixed defect' },
          { value: 7, label: 'Reversible defect' },
        ],
      },
      {
        name: 'ChestPainType',
        label: 'Chest pain type',
        kind: 'categorical',
        unit: null,
        minimum: 1,
        maximum: 4,
        typical: 4,
        decimals: 0,
        group: 'Symptoms',
        description: 'Symptom type of chest pain reported by patient.',
        choices: [
          { value: 1, label: 'Typical angina' },
          { value: 2, label: 'Atypical angina' },
          { value: 3, label: 'Non-anginal pain' },
          { value: 4, label: 'Asymptomatic' },
        ],
      },
      {
        name: 'Age',
        label: 'Age',
        kind: 'integer',
        unit: 'years',
        minimum: 20,
        maximum: 90,
        typical: 54,
        decimals: 0,
        group: 'General',
        description: 'Patient age in years.',
        choices: [],
      },
      {
        name: 'Sex',
        label: 'Biological sex',
        kind: 'binary',
        unit: null,
        minimum: 0,
        maximum: 1,
        typical: 1,
        decimals: 0,
        group: 'General',
        description: 'Biological sex assigned at birth (0 = Female, 1 = Male).',
        choices: [
          { value: 0, label: 'Female' },
          { value: 1, label: 'Male' },
        ],
      },
    ],
  },
  {
    key: 'parkinsons',
    name: 'Parkinsonian dysphonia risk',
    short_name: "Parkinson's",
    outcome:
      'Presence of Parkinsonian dysphonia based on acoustic vocal measurements.',
    summary:
      'Screens for vocal impairment associated with Parkinson’s disease using 22 biomedical voice measurements extracted from sustained vocalization recordings.',
    intended_use:
      'Non-invasive triage aid in community settings or remote tele-health screening to identify candidates for comprehensive neurological evaluation.',
    limitations: [
      'The dataset contains multiple voice recordings from the same individual; standard cross-validation inflates performance due to speaker overlap.',
      'Acoustic features require clean audio recorded with standardized microphone gains.',
      'Does not distinguish Parkinsonian vocal tremors from essential vocal tremor.',
    ],
    dataset: {
      name: 'Oxford Parkinson Voice Dataset',
      url: 'https://archive.ics.uci.edu/ml/datasets/parkinsons',
      cohort:
        '31 individuals (23 with Parkinson’s disease, 8 healthy controls) recorded under sustained vowel phonations.',
      citation:
        'Little, M.A., McSharry, P.E., Roberts, S.J., Costello, D.A.E., Moroz, I.M. (2007). Exploiting Nonlinear Recurrence and Fractal Scaling Properties for Voice Disorder Detection.',
    },
    positive_label: 'Elevated risk of Parkinsonian dysphonia',
    negative_label: 'No elevated risk detected',
    input_mode: 'vector',
    icon: 'activity',
    model_available: true,
    features: [
      {
        name: 'MDVP:Fo(Hz)',
        label: 'Average vocal fundamental frequency',
        kind: 'number',
        unit: 'Hz',
        minimum: 80,
        maximum: 260,
        typical: 119.99,
        decimals: 2,
        group: 'Frequency',
        description: 'Average vocal fundamental frequency in Hertz.',
        choices: [],
      },
      {
        name: 'MDVP:Fhi(Hz)',
        label: 'Maximum vocal fundamental frequency',
        kind: 'number',
        unit: 'Hz',
        minimum: 100,
        maximum: 600,
        typical: 157.30,
        decimals: 2,
        group: 'Frequency',
        description: 'Maximum vocal fundamental frequency in Hertz.',
        choices: [],
      },
      {
        name: 'MDVP:Flo(Hz)',
        label: 'Minimum vocal fundamental frequency',
        kind: 'number',
        unit: 'Hz',
        minimum: 60,
        maximum: 240,
        typical: 74.99,
        decimals: 2,
        group: 'Frequency',
        description: 'Minimum vocal fundamental frequency in Hertz.',
        choices: [],
      },
      {
        name: 'MDVP:Jitter(%)',
        label: 'Fundamental frequency jitter (%)',
        kind: 'number',
        unit: '%',
        minimum: 0.001,
        maximum: 0.05,
        typical: 0.0078,
        decimals: 4,
        group: 'Jitter',
        description: 'Percentage variation in fundamental frequency.',
        choices: [],
      },
      {
        name: 'MDVP:Jitter(Abs)',
        label: 'Absolute jitter',
        kind: 'number',
        unit: 'ms',
        minimum: 0.00001,
        maximum: 0.0003,
        typical: 0.00007,
        decimals: 5,
        group: 'Jitter',
        description: 'Absolute cycle-to-cycle variation in fundamental frequency.',
        choices: [],
      },
      {
        name: 'MDVP:RAP',
        label: 'Relative amplitude perturbation (RAP)',
        kind: 'number',
        unit: null,
        minimum: 0.0005,
        maximum: 0.03,
        typical: 0.0037,
        decimals: 4,
        group: 'Jitter',
        description: 'Relative perturbation of frequency period.',
        choices: [],
      },
      {
        name: 'MDVP:PPQ',
        label: 'Five-point period perturbation (PPQ)',
        kind: 'number',
        unit: null,
        minimum: 0.0005,
        maximum: 0.03,
        typical: 0.0055,
        decimals: 4,
        group: 'Jitter',
        description: 'Five-point period perturbation quotient.',
        choices: [],
      },
      {
        name: 'Jitter:DDP',
        label: 'Average absolute difference of differences (DDP)',
        kind: 'number',
        unit: null,
        minimum: 0.001,
        maximum: 0.1,
        typical: 0.011,
        decimals: 4,
        group: 'Jitter',
        description: 'Average absolute difference of consecutive pitch differences.',
        choices: [],
      },
      {
        name: 'MDVP:Shimmer',
        label: 'Amplitude shimmer',
        kind: 'number',
        unit: null,
        minimum: 0.005,
        maximum: 0.15,
        typical: 0.043,
        decimals: 4,
        group: 'Shimmer',
        description: 'Cycle-to-cycle variation in amplitude.',
        choices: [],
      },
      {
        name: 'MDVP:Shimmer(dB)',
        label: 'Amplitude shimmer in dB',
        kind: 'number',
        unit: 'dB',
        minimum: 0.05,
        maximum: 1.5,
        typical: 0.426,
        decimals: 3,
        group: 'Shimmer',
        description: 'Amplitude variation expressed in decibels.',
        choices: [],
      },
      {
        name: 'Shimmer:APQ3',
        label: 'Three-point amplitude perturbation (APQ3)',
        kind: 'number',
        unit: null,
        minimum: 0.002,
        maximum: 0.08,
        typical: 0.0218,
        decimals: 4,
        group: 'Shimmer',
        description: 'Three-point amplitude perturbation quotient.',
        choices: [],
      },
      {
        name: 'Shimmer:APQ5',
        label: 'Five-point amplitude perturbation (APQ5)',
        kind: 'number',
        unit: null,
        minimum: 0.002,
        maximum: 0.08,
        typical: 0.0313,
        decimals: 4,
        group: 'Shimmer',
        description: 'Five-point amplitude perturbation quotient.',
        choices: [],
      },
      {
        name: 'MDVP:APQ',
        label: '11-point amplitude perturbation (APQ)',
        kind: 'number',
        unit: null,
        minimum: 0.002,
        maximum: 0.1,
        typical: 0.0297,
        decimals: 4,
        group: 'Shimmer',
        description: '11-point amplitude perturbation quotient.',
        choices: [],
      },
      {
        name: 'Shimmer:DDA',
        label: 'Average absolute shimmer difference (DDA)',
        kind: 'number',
        unit: null,
        minimum: 0.005,
        maximum: 0.2,
        typical: 0.0654,
        decimals: 4,
        group: 'Shimmer',
        description: 'Average absolute difference between consecutive amplitude differences.',
        choices: [],
      },
      {
        name: 'NHR',
        label: 'Noise-to-harmonics ratio (NHR)',
        kind: 'number',
        unit: null,
        minimum: 0.0001,
        maximum: 0.35,
        typical: 0.0221,
        decimals: 4,
        group: 'Noise',
        description: 'Ratio of noise to tonal components in the voice signal.',
        choices: [],
      },
      {
        name: 'HNR',
        label: 'Harmonics-to-noise ratio (HNR)',
        kind: 'number',
        unit: 'dB',
        minimum: 8.0,
        maximum: 35.0,
        typical: 21.03,
        decimals: 2,
        group: 'Noise',
        description: 'Ratio of harmonics to noise components in dB.',
        choices: [],
      },
      {
        name: 'RPDE',
        label: 'Recurrence period density entropy (RPDE)',
        kind: 'number',
        unit: null,
        minimum: 0.2,
        maximum: 0.8,
        typical: 0.498,
        decimals: 3,
        group: 'Nonlinear',
        description: 'Nonlinear dynamical complexity measure of pitch periodicity.',
        choices: [],
      },
      {
        name: 'DFA',
        label: 'Detrended fluctuation analysis (DFA)',
        kind: 'number',
        unit: null,
        minimum: 0.5,
        maximum: 0.9,
        typical: 0.718,
        decimals: 3,
        group: 'Nonlinear',
        description: 'Signal fractal scaling exponent measure.',
        choices: [],
      },
      {
        name: 'spread1',
        label: 'Nonlinear fundamental frequency variation (spread1)',
        kind: 'number',
        unit: null,
        minimum: -8.0,
        maximum: -2.0,
        typical: -6.07,
        decimals: 2,
        group: 'Nonlinear',
        description: 'Nonlinear dynamic measure of fundamental frequency variation.',
        choices: [],
      },
      {
        name: 'spread2',
        label: 'Nonlinear fundamental frequency variation (spread2)',
        kind: 'number',
        unit: null,
        minimum: 0.05,
        maximum: 0.5,
        typical: 0.226,
        decimals: 3,
        group: 'Nonlinear',
        description: 'Nonlinear dynamic measure of fundamental frequency variation.',
        choices: [],
      },
      {
        name: 'D2',
        label: 'Correlation dimension (D2)',
        kind: 'number',
        unit: null,
        minimum: 1.0,
        maximum: 3.8,
        typical: 2.38,
        decimals: 2,
        group: 'Nonlinear',
        description: 'Nonlinear measure of voice attractor dimensionality.',
        choices: [],
      },
      {
        name: 'PPE',
        label: 'Pitch period entropy (PPE)',
        kind: 'number',
        unit: null,
        minimum: 0.04,
        maximum: 0.6,
        typical: 0.206,
        decimals: 3,
        group: 'Nonlinear',
        description: 'Pitch period entropy measuring logarithmic pitch variation.',
        choices: [],
      },
    ],
  },
];

export const MOCK_EXAMPLES: Record<string, ExampleRecord[]> = {
  diabetes: [
    {
      label: 'Clear negative (Young, low glucose/BMI)',
      actual_outcome: 0,
      model_probability: 0.052,
      values: {
        Glucose: 85,
        Insulin: 60,
        BloodPressure: 66,
        BMI: 22.5,
        SkinThickness: 18,
        DiabetesPedigreeFunction: 0.18,
        Age: 23,
        Pregnancies: 1,
      },
    },
    {
      label: 'Borderline, scored above threshold',
      actual_outcome: 1,
      model_probability: 0.428,
      values: {
        Glucose: 128,
        Insulin: 110,
        BloodPressure: 78,
        BMI: 34.2,
        SkinThickness: 28,
        DiabetesPedigreeFunction: 0.52,
        Age: 38,
        Pregnancies: 4,
      },
    },
    {
      label: 'High risk (Marked hyperglycemia & family history)',
      actual_outcome: 1,
      model_probability: 0.815,
      values: {
        Glucose: 172,
        Insulin: 215,
        BloodPressure: 84,
        BMI: 39.1,
        SkinThickness: 36,
        DiabetesPedigreeFunction: 0.88,
        Age: 51,
        Pregnancies: 7,
      },
    },
  ],
  heart: [
    {
      label: 'Low risk (Asymptomatic, normal stress ECG)',
      actual_outcome: 0,
      model_probability: 0.08,
      values: {
        RestingBP: 120,
        Cholesterol: 198,
        FastingBS: 0,
        RestingECG: 0,
        MaxHR: 168,
        ExerciseAngina: 0,
        Oldpeak: 0.0,
        ST_Slope: 1,
        Ca: 0,
        Thal: 3,
        ChestPainType: 3,
        Age: 42,
        Sex: 0,
      },
    },
    {
      label: 'Elevated risk (Exertional angina, ST depression)',
      actual_outcome: 1,
      model_probability: 0.68,
      values: {
        RestingBP: 145,
        Cholesterol: 275,
        FastingBS: 1,
        RestingECG: 1,
        MaxHR: 122,
        ExerciseAngina: 1,
        Oldpeak: 2.3,
        ST_Slope: 2,
        Ca: 2,
        Thal: 7,
        ChestPainType: 1,
        Age: 61,
        Sex: 1,
      },
    },
  ],
  parkinsons: [
    {
      label: 'Healthy control phonation sample',
      actual_outcome: 0,
      model_probability: 0.09,
      values: {
        'MDVP:Fo(Hz)': 197.076,
        'MDVP:Fhi(Hz)': 206.896,
        'MDVP:Flo(Hz)': 192.055,
        'MDVP:Jitter(%)': 0.00289,
        'MDVP:Jitter(Abs)': 0.00001,
        'MDVP:RAP': 0.00166,
        'MDVP:PPQ': 0.00168,
        'Jitter:DDP': 0.00498,
        'MDVP:Shimmer': 0.01098,
        'MDVP:Shimmer(dB)': 0.097,
        'Shimmer:APQ3': 0.00563,
        'Shimmer:APQ5': 0.0068,
        'MDVP:APQ': 0.00802,
        'Shimmer:DDA': 0.01689,
        NHR: 0.00339,
        HNR: 26.775,
        RPDE: 0.422229,
        DFA: 0.741367,
        spread1: -7.3483,
        spread2: 0.177551,
        D2: 1.743867,
        PPE: 0.085569,
      },
    },
    {
      label: 'Parkinsonian voice profile (High jitter/shimmer)',
      actual_outcome: 1,
      model_probability: 0.88,
      values: {
        'MDVP:Fo(Hz)': 119.992,
        'MDVP:Fhi(Hz)': 157.302,
        'MDVP:Flo(Hz)': 74.997,
        'MDVP:Jitter(%)': 0.00784,
        'MDVP:Jitter(Abs)': 0.00007,
        'MDVP:RAP': 0.0037,
        'MDVP:PPQ': 0.00554,
        'Jitter:DDP': 0.01109,
        'MDVP:Shimmer': 0.04374,
        'MDVP:Shimmer(dB)': 0.426,
        'Shimmer:APQ3': 0.02182,
        'Shimmer:APQ5': 0.0313,
        'MDVP:APQ': 0.02971,
        'Shimmer:DDA': 0.06545,
        NHR: 0.02211,
        HNR: 21.033,
        RPDE: 0.498505,
        DFA: 0.718099,
        spread1: -5.736781,
        spread2: 0.246536,
        D2: 2.52222,
        PPE: 0.231221,
      },
    },
  ],
};

// Generated from models/*.metrics.json by the training pipeline.
// These mirror the real shipped metrics so the offline demo never shows
// figures that disagree with the API. Regenerate after `make train`.
export const MOCK_METRICS: Record<string, MetricsResponse> = {
  diabetes: {
    "selected_model": "logreg_interactions",
    "calibration_method": "isotonic",
    "n_rows": 768,
    "n_features": 8,
    "prevalence": 0.349,
    "threshold": 0.262,
    "evaluation_protocol": "held_out_test",
    "leaderboard": {
      "logreg_C0.1": {
        "mean_roc_auc": 0.8415,
        "std_roc_auc": 0.0532
      },
      "logreg_C1": {
        "mean_roc_auc": 0.8404,
        "std_roc_auc": 0.0532
      },
      "logreg_C10": {
        "mean_roc_auc": 0.8402,
        "std_roc_auc": 0.0535
      },
      "logreg_l1_C0.1": {
        "mean_roc_auc": 0.8394,
        "std_roc_auc": 0.0544
      },
      "logreg_l1_C1": {
        "mean_roc_auc": 0.8404,
        "std_roc_auc": 0.0531
      },
      "logreg_knn_impute": {
        "mean_roc_auc": 0.8417,
        "std_roc_auc": 0.0522
      },
      "svm_rbf_C1": {
        "mean_roc_auc": 0.8267,
        "std_roc_auc": 0.0469
      },
      "svm_rbf_C10": {
        "mean_roc_auc": 0.7803,
        "std_roc_auc": 0.0311
      },
      "random_forest": {
        "mean_roc_auc": 0.8228,
        "std_roc_auc": 0.0474
      },
      "random_forest_deep": {
        "mean_roc_auc": 0.815,
        "std_roc_auc": 0.0458
      },
      "extra_trees": {
        "mean_roc_auc": 0.835,
        "std_roc_auc": 0.0474
      },
      "gradient_boosting_shallow": {
        "mean_roc_auc": 0.8183,
        "std_roc_auc": 0.0497
      },
      "gradient_boosting_slow": {
        "mean_roc_auc": 0.8158,
        "std_roc_auc": 0.0574
      },
      "logreg_interactions": {
        "mean_roc_auc": 0.8453,
        "std_roc_auc": 0.0525
      },
      "logreg_interactions_l1": {
        "mean_roc_auc": 0.8412,
        "std_roc_auc": 0.0522
      }
    },
    "evaluation": {
      "n_samples": 154,
      "roc_auc": 0.8261,
      "average_precision": 0.6634,
      "brier_score": 0.1616,
      "operating_point": {
        "threshold": 0.262,
        "accuracy": 0.6818,
        "sensitivity": 0.8333,
        "specificity": 0.6,
        "precision": 0.5294,
        "npv": 0.8696,
        "f1": 0.6475,
        "confusion_matrix": {
          "true_negative": 60,
          "false_positive": 40,
          "false_negative": 9,
          "true_positive": 45
        }
      },
      "balanced_operating_point": {
        "threshold": 0.511,
        "accuracy": 0.7792,
        "sensitivity": 0.6481,
        "specificity": 0.85,
        "precision": 0.7,
        "npv": 0.8173,
        "f1": 0.6731,
        "confusion_matrix": {
          "true_negative": 85,
          "false_positive": 15,
          "false_negative": 19,
          "true_positive": 35
        }
      },
      "roc_curve": [
        {
          "fpr": 0.0,
          "tpr": 0.0
        },
        {
          "fpr": 0.02,
          "tpr": 0.0556
        },
        {
          "fpr": 0.02,
          "tpr": 0.1111
        },
        {
          "fpr": 0.03,
          "tpr": 0.1111
        },
        {
          "fpr": 0.03,
          "tpr": 0.1296
        },
        {
          "fpr": 0.04,
          "tpr": 0.1296
        },
        {
          "fpr": 0.04,
          "tpr": 0.1667
        },
        {
          "fpr": 0.04,
          "tpr": 0.2037
        },
        {
          "fpr": 0.04,
          "tpr": 0.2963
        },
        {
          "fpr": 0.06,
          "tpr": 0.3148
        },
        {
          "fpr": 0.06,
          "tpr": 0.3704
        },
        {
          "fpr": 0.07,
          "tpr": 0.4074
        },
        {
          "fpr": 0.07,
          "tpr": 0.4444
        },
        {
          "fpr": 0.08,
          "tpr": 0.4444
        },
        {
          "fpr": 0.08,
          "tpr": 0.5
        },
        {
          "fpr": 0.09,
          "tpr": 0.5
        },
        {
          "fpr": 0.11,
          "tpr": 0.5185
        },
        {
          "fpr": 0.11,
          "tpr": 0.537
        },
        {
          "fpr": 0.13,
          "tpr": 0.537
        },
        {
          "fpr": 0.13,
          "tpr": 0.5741
        },
        {
          "fpr": 0.15,
          "tpr": 0.6481
        },
        {
          "fpr": 0.16,
          "tpr": 0.6481
        },
        {
          "fpr": 0.19,
          "tpr": 0.6481
        },
        {
          "fpr": 0.21,
          "tpr": 0.6481
        },
        {
          "fpr": 0.21,
          "tpr": 0.6667
        },
        {
          "fpr": 0.22,
          "tpr": 0.6667
        },
        {
          "fpr": 0.24,
          "tpr": 0.7037
        },
        {
          "fpr": 0.26,
          "tpr": 0.7037
        },
        {
          "fpr": 0.28,
          "tpr": 0.7593
        },
        {
          "fpr": 0.3,
          "tpr": 0.7593
        },
        {
          "fpr": 0.3,
          "tpr": 0.7778
        },
        {
          "fpr": 0.31,
          "tpr": 0.7778
        },
        {
          "fpr": 0.31,
          "tpr": 0.7963
        },
        {
          "fpr": 0.32,
          "tpr": 0.7963
        },
        {
          "fpr": 0.33,
          "tpr": 0.8148
        },
        {
          "fpr": 0.35,
          "tpr": 0.8148
        },
        {
          "fpr": 0.39,
          "tpr": 0.8148
        },
        {
          "fpr": 0.39,
          "tpr": 0.8333
        },
        {
          "fpr": 0.4,
          "tpr": 0.8333
        },
        {
          "fpr": 0.43,
          "tpr": 0.8333
        },
        {
          "fpr": 0.43,
          "tpr": 0.8519
        },
        {
          "fpr": 0.44,
          "tpr": 0.8519
        },
        {
          "fpr": 0.44,
          "tpr": 0.8704
        },
        {
          "fpr": 0.45,
          "tpr": 0.8704
        },
        {
          "fpr": 0.51,
          "tpr": 0.963
        },
        {
          "fpr": 0.52,
          "tpr": 0.963
        },
        {
          "fpr": 0.52,
          "tpr": 0.9815
        },
        {
          "fpr": 0.54,
          "tpr": 0.9815
        },
        {
          "fpr": 0.55,
          "tpr": 1.0
        },
        {
          "fpr": 0.57,
          "tpr": 1.0
        },
        {
          "fpr": 0.62,
          "tpr": 1.0
        },
        {
          "fpr": 0.64,
          "tpr": 1.0
        },
        {
          "fpr": 0.76,
          "tpr": 1.0
        },
        {
          "fpr": 0.77,
          "tpr": 1.0
        },
        {
          "fpr": 0.83,
          "tpr": 1.0
        },
        {
          "fpr": 0.88,
          "tpr": 1.0
        },
        {
          "fpr": 1.0,
          "tpr": 1.0
        }
      ],
      "calibration": [
        {
          "bin_lower": 0.0,
          "bin_upper": 0.1,
          "mean_predicted": 0.0222,
          "observed_rate": 0.0,
          "count": 44
        },
        {
          "bin_lower": 0.1,
          "bin_upper": 0.2,
          "mean_predicted": 0.1459,
          "observed_rate": 0.2,
          "count": 5
        },
        {
          "bin_lower": 0.2,
          "bin_upper": 0.3,
          "mean_predicted": 0.2401,
          "observed_rate": 0.3333,
          "count": 27
        },
        {
          "bin_lower": 0.3,
          "bin_upper": 0.4,
          "mean_predicted": 0.341,
          "observed_rate": 0.375,
          "count": 8
        },
        {
          "bin_lower": 0.4,
          "bin_upper": 0.5,
          "mean_predicted": 0.4549,
          "observed_rate": 0.3,
          "count": 20
        },
        {
          "bin_lower": 0.5,
          "bin_upper": 0.6,
          "mean_predicted": 0.5385,
          "observed_rate": 0.5714,
          "count": 14
        },
        {
          "bin_lower": 0.6,
          "bin_upper": 0.7,
          "mean_predicted": 0.6574,
          "observed_rate": 0.6667,
          "count": 6
        },
        {
          "bin_lower": 0.7,
          "bin_upper": 0.8,
          "mean_predicted": 0.7352,
          "observed_rate": 0.8333,
          "count": 6
        },
        {
          "bin_lower": 0.8,
          "bin_upper": 0.9,
          "mean_predicted": 0.8574,
          "observed_rate": 0.7857,
          "count": 14
        },
        {
          "bin_lower": 0.9,
          "bin_upper": 1.0,
          "mean_predicted": 0.9386,
          "observed_rate": 0.7,
          "count": 10
        }
      ]
    }
  },
  heart: {
    "selected_model": "extra_trees",
    "calibration_method": "sigmoid",
    "n_rows": 303,
    "n_features": 13,
    "prevalence": 0.4587,
    "threshold": 0.3867,
    "evaluation_protocol": "held_out_test",
    "leaderboard": {
      "logreg_C0.1": {
        "mean_roc_auc": 0.8975,
        "std_roc_auc": 0.0146
      },
      "logreg_C1": {
        "mean_roc_auc": 0.8979,
        "std_roc_auc": 0.0104
      },
      "logreg_C10": {
        "mean_roc_auc": 0.8965,
        "std_roc_auc": 0.009
      },
      "logreg_l1_C0.1": {
        "mean_roc_auc": 0.8855,
        "std_roc_auc": 0.0184
      },
      "logreg_l1_C1": {
        "mean_roc_auc": 0.8961,
        "std_roc_auc": 0.0106
      },
      "logreg_knn_impute": {
        "mean_roc_auc": 0.8961,
        "std_roc_auc": 0.009
      },
      "svm_rbf_C1": {
        "mean_roc_auc": 0.8793,
        "std_roc_auc": 0.0262
      },
      "svm_rbf_C10": {
        "mean_roc_auc": 0.8208,
        "std_roc_auc": 0.0385
      },
      "random_forest": {
        "mean_roc_auc": 0.8941,
        "std_roc_auc": 0.018
      },
      "random_forest_deep": {
        "mean_roc_auc": 0.8902,
        "std_roc_auc": 0.0151
      },
      "extra_trees": {
        "mean_roc_auc": 0.9067,
        "std_roc_auc": 0.0199
      },
      "gradient_boosting_shallow": {
        "mean_roc_auc": 0.8662,
        "std_roc_auc": 0.0212
      },
      "gradient_boosting_slow": {
        "mean_roc_auc": 0.8601,
        "std_roc_auc": 0.0271
      },
      "logreg_interactions": {
        "mean_roc_auc": 0.8892,
        "std_roc_auc": 0.0195
      },
      "logreg_interactions_l1": {
        "mean_roc_auc": 0.8841,
        "std_roc_auc": 0.0209
      }
    },
    "evaluation": {
      "n_samples": 61,
      "roc_auc": 0.9448,
      "average_precision": 0.9484,
      "brier_score": 0.0998,
      "operating_point": {
        "threshold": 0.3867,
        "accuracy": 0.8197,
        "sensitivity": 0.8929,
        "specificity": 0.7576,
        "precision": 0.7576,
        "npv": 0.8929,
        "f1": 0.8197,
        "confusion_matrix": {
          "true_negative": 25,
          "false_positive": 8,
          "false_negative": 3,
          "true_positive": 25
        }
      },
      "balanced_operating_point": {
        "threshold": 0.6696,
        "accuracy": 0.8852,
        "sensitivity": 0.7857,
        "specificity": 0.9697,
        "precision": 0.9565,
        "npv": 0.8421,
        "f1": 0.8627,
        "confusion_matrix": {
          "true_negative": 32,
          "false_positive": 1,
          "false_negative": 6,
          "true_positive": 22
        }
      },
      "roc_curve": [
        {
          "fpr": 0.0,
          "tpr": 0.0
        },
        {
          "fpr": 0.0,
          "tpr": 0.0357
        },
        {
          "fpr": 0.0,
          "tpr": 0.7143
        },
        {
          "fpr": 0.0303,
          "tpr": 0.7143
        },
        {
          "fpr": 0.0303,
          "tpr": 0.7857
        },
        {
          "fpr": 0.0909,
          "tpr": 0.7857
        },
        {
          "fpr": 0.0909,
          "tpr": 0.8214
        },
        {
          "fpr": 0.1515,
          "tpr": 0.8214
        },
        {
          "fpr": 0.1515,
          "tpr": 0.8929
        },
        {
          "fpr": 0.2424,
          "tpr": 0.8929
        },
        {
          "fpr": 0.2424,
          "tpr": 0.9286
        },
        {
          "fpr": 0.3333,
          "tpr": 0.9286
        },
        {
          "fpr": 0.3333,
          "tpr": 0.9643
        },
        {
          "fpr": 0.5152,
          "tpr": 0.9643
        },
        {
          "fpr": 0.5152,
          "tpr": 1.0
        },
        {
          "fpr": 1.0,
          "tpr": 1.0
        }
      ],
      "calibration": [
        {
          "bin_lower": 0.0,
          "bin_upper": 0.1,
          "mean_predicted": 0.0786,
          "observed_rate": 0.0,
          "count": 11
        },
        {
          "bin_lower": 0.1,
          "bin_upper": 0.2,
          "mean_predicted": 0.1548,
          "observed_rate": 0.1,
          "count": 10
        },
        {
          "bin_lower": 0.2,
          "bin_upper": 0.3,
          "mean_predicted": 0.2148,
          "observed_rate": 0.0,
          "count": 2
        },
        {
          "bin_lower": 0.3,
          "bin_upper": 0.4,
          "mean_predicted": 0.3481,
          "observed_rate": 0.4,
          "count": 5
        },
        {
          "bin_lower": 0.4,
          "bin_upper": 0.5,
          "mean_predicted": 0.4427,
          "observed_rate": 0.0,
          "count": 3
        },
        {
          "bin_lower": 0.5,
          "bin_upper": 0.6,
          "mean_predicted": 0.5398,
          "observed_rate": 0.6,
          "count": 5
        },
        {
          "bin_lower": 0.6,
          "bin_upper": 0.7,
          "mean_predicted": 0.6565,
          "observed_rate": 0.3333,
          "count": 3
        },
        {
          "bin_lower": 0.7,
          "bin_upper": 0.8,
          "mean_predicted": 0.7592,
          "observed_rate": 0.8333,
          "count": 6
        },
        {
          "bin_lower": 0.8,
          "bin_upper": 0.9,
          "mean_predicted": 0.8749,
          "observed_rate": 1.0,
          "count": 12
        },
        {
          "bin_lower": 0.9,
          "bin_upper": 1.0,
          "mean_predicted": 0.9255,
          "observed_rate": 1.0,
          "count": 4
        }
      ]
    }
  },
  parkinsons: {
    "selected_model": "logreg_l1_C0.1",
    "calibration_method": "sigmoid",
    "n_rows": 195,
    "n_features": 22,
    "prevalence": 0.7538,
    "threshold": 0.6602,
    "evaluation_protocol": "pooled_grouped_cv",
    "leaderboard": {
      "logreg_C0.1": {
        "mean_roc_auc": 0.7933,
        "std_roc_auc": 0.1559
      },
      "logreg_C1": {
        "mean_roc_auc": 0.722,
        "std_roc_auc": 0.2018
      },
      "logreg_C10": {
        "mean_roc_auc": 0.6665,
        "std_roc_auc": 0.2119
      },
      "logreg_l1_C0.1": {
        "mean_roc_auc": 0.8322,
        "std_roc_auc": 0.1811
      },
      "logreg_l1_C1": {
        "mean_roc_auc": 0.7081,
        "std_roc_auc": 0.2376
      },
      "logreg_knn_impute": {
        "mean_roc_auc": 0.722,
        "std_roc_auc": 0.2018
      },
      "svm_rbf_C1": {
        "mean_roc_auc": 0.6618,
        "std_roc_auc": 0.183
      },
      "svm_rbf_C10": {
        "mean_roc_auc": 0.5928,
        "std_roc_auc": 0.2699
      },
      "random_forest": {
        "mean_roc_auc": 0.7585,
        "std_roc_auc": 0.1219
      },
      "random_forest_deep": {
        "mean_roc_auc": 0.7591,
        "std_roc_auc": 0.1264
      },
      "extra_trees": {
        "mean_roc_auc": 0.7705,
        "std_roc_auc": 0.1272
      },
      "gradient_boosting_shallow": {
        "mean_roc_auc": 0.7439,
        "std_roc_auc": 0.1611
      },
      "gradient_boosting_slow": {
        "mean_roc_auc": 0.7361,
        "std_roc_auc": 0.1406
      }
    },
    "evaluation": {
      "n_samples": 195,
      "roc_auc": 0.8221,
      "average_precision": 0.9341,
      "brier_score": 0.1335,
      "operating_point": {
        "threshold": 0.6602,
        "accuracy": 0.7897,
        "sensitivity": 0.8639,
        "specificity": 0.5625,
        "precision": 0.8581,
        "npv": 0.5745,
        "f1": 0.861,
        "confusion_matrix": {
          "true_negative": 27,
          "false_positive": 21,
          "false_negative": 20,
          "true_positive": 127
        }
      },
      "balanced_operating_point": {
        "threshold": 0.8599,
        "accuracy": 0.6564,
        "sensitivity": 0.5646,
        "specificity": 0.9375,
        "precision": 0.9651,
        "npv": 0.4128,
        "f1": 0.7124,
        "confusion_matrix": {
          "true_negative": 45,
          "false_positive": 3,
          "false_negative": 64,
          "true_positive": 83
        }
      },
      "roc_curve": [
        {
          "fpr": 0.0,
          "tpr": 0.0
        },
        {
          "fpr": 0.0,
          "tpr": 0.0068
        },
        {
          "fpr": 0.0,
          "tpr": 0.2653
        },
        {
          "fpr": 0.0208,
          "tpr": 0.2653
        },
        {
          "fpr": 0.0208,
          "tpr": 0.3741
        },
        {
          "fpr": 0.0417,
          "tpr": 0.3741
        },
        {
          "fpr": 0.0417,
          "tpr": 0.4354
        },
        {
          "fpr": 0.0625,
          "tpr": 0.4354
        },
        {
          "fpr": 0.0625,
          "tpr": 0.5646
        },
        {
          "fpr": 0.1042,
          "tpr": 0.5646
        },
        {
          "fpr": 0.1042,
          "tpr": 0.5986
        },
        {
          "fpr": 0.125,
          "tpr": 0.5986
        },
        {
          "fpr": 0.125,
          "tpr": 0.6122
        },
        {
          "fpr": 0.1667,
          "tpr": 0.6122
        },
        {
          "fpr": 0.1667,
          "tpr": 0.6259
        },
        {
          "fpr": 0.1875,
          "tpr": 0.6259
        },
        {
          "fpr": 0.1875,
          "tpr": 0.6395
        },
        {
          "fpr": 0.2083,
          "tpr": 0.6395
        },
        {
          "fpr": 0.2083,
          "tpr": 0.6667
        },
        {
          "fpr": 0.2708,
          "tpr": 0.6667
        },
        {
          "fpr": 0.2708,
          "tpr": 0.6803
        },
        {
          "fpr": 0.2917,
          "tpr": 0.6803
        },
        {
          "fpr": 0.2917,
          "tpr": 0.6939
        },
        {
          "fpr": 0.3125,
          "tpr": 0.6939
        },
        {
          "fpr": 0.3125,
          "tpr": 0.7075
        },
        {
          "fpr": 0.3333,
          "tpr": 0.7075
        },
        {
          "fpr": 0.3333,
          "tpr": 0.7143
        },
        {
          "fpr": 0.375,
          "tpr": 0.7143
        },
        {
          "fpr": 0.375,
          "tpr": 0.7279
        },
        {
          "fpr": 0.3958,
          "tpr": 0.7279
        },
        {
          "fpr": 0.3958,
          "tpr": 0.7959
        },
        {
          "fpr": 0.4167,
          "tpr": 0.7959
        },
        {
          "fpr": 0.4167,
          "tpr": 0.8231
        },
        {
          "fpr": 0.4375,
          "tpr": 0.8231
        },
        {
          "fpr": 0.4375,
          "tpr": 0.8639
        },
        {
          "fpr": 0.4583,
          "tpr": 0.8639
        },
        {
          "fpr": 0.4583,
          "tpr": 0.8776
        },
        {
          "fpr": 0.4792,
          "tpr": 0.8776
        },
        {
          "fpr": 0.4792,
          "tpr": 0.8844
        },
        {
          "fpr": 0.5,
          "tpr": 0.8844
        },
        {
          "fpr": 0.5,
          "tpr": 0.9184
        },
        {
          "fpr": 0.5208,
          "tpr": 0.9184
        },
        {
          "fpr": 0.5208,
          "tpr": 0.9592
        },
        {
          "fpr": 0.5625,
          "tpr": 0.9592
        },
        {
          "fpr": 0.5625,
          "tpr": 0.966
        },
        {
          "fpr": 0.5833,
          "tpr": 0.966
        },
        {
          "fpr": 0.5833,
          "tpr": 0.9728
        },
        {
          "fpr": 0.6667,
          "tpr": 0.9728
        },
        {
          "fpr": 0.6667,
          "tpr": 0.9932
        },
        {
          "fpr": 0.6875,
          "tpr": 0.9932
        },
        {
          "fpr": 0.6875,
          "tpr": 1.0
        },
        {
          "fpr": 1.0,
          "tpr": 1.0
        }
      ],
      "calibration": [
        {
          "bin_lower": 0.1,
          "bin_upper": 0.2,
          "mean_predicted": 0.1872,
          "observed_rate": 0.0,
          "count": 1
        },
        {
          "bin_lower": 0.2,
          "bin_upper": 0.3,
          "mean_predicted": 0.267,
          "observed_rate": 0.0,
          "count": 9
        },
        {
          "bin_lower": 0.3,
          "bin_upper": 0.4,
          "mean_predicted": 0.3523,
          "observed_rate": 0.3077,
          "count": 13
        },
        {
          "bin_lower": 0.4,
          "bin_upper": 0.5,
          "mean_predicted": 0.4467,
          "observed_rate": 0.5,
          "count": 8
        },
        {
          "bin_lower": 0.5,
          "bin_upper": 0.6,
          "mean_predicted": 0.5394,
          "observed_rate": 0.8571,
          "count": 7
        },
        {
          "bin_lower": 0.6,
          "bin_upper": 0.7,
          "mean_predicted": 0.6537,
          "observed_rate": 0.7778,
          "count": 18
        },
        {
          "bin_lower": 0.7,
          "bin_upper": 0.8,
          "mean_predicted": 0.7491,
          "observed_rate": 0.7241,
          "count": 29
        },
        {
          "bin_lower": 0.8,
          "bin_upper": 0.9,
          "mean_predicted": 0.852,
          "observed_rate": 0.7907,
          "count": 43
        },
        {
          "bin_lower": 0.9,
          "bin_upper": 1.0,
          "mean_predicted": 0.9567,
          "observed_rate": 0.9552,
          "count": 67
        }
      ]
    },
    "leakage_check": {
      "ungrouped_cv_roc_auc": 0.8947,
      "grouped_cv_roc_auc": 0.8322,
      "inflation": 0.0625,
      "by_model": {
        "selected": {
          "model": "logreg_l1_C0.1",
          "ungrouped_cv_roc_auc": 0.8947,
          "grouped_cv_roc_auc": 0.8322,
          "inflation": 0.0625
        },
        "random_forest": {
          "model": "random_forest",
          "ungrouped_cv_roc_auc": 0.9576,
          "grouped_cv_roc_auc": 0.7585,
          "inflation": 0.1991
        }
      }
    }
  },
};

/**
 * Calculates mock risk prediction based on submitted feature values.
 */
export function calculateMockPredict(
  conditionKey: string,
  req: PredictRequest
): PredictResponse | ValidationErrorResponse {
  const cond = MOCK_CONDITIONS.find((c) => c.key === conditionKey);
  if (!cond) {
    return {
      error: 'condition_not_found',
      detail: `Condition '${conditionKey}' not found.`,
      problems: [],
    };
  }

  // Validate inputs against schema
  const problems = [];
  const vals = req.values || {};

  for (const feat of cond.features) {
    const rawVal = vals[feat.name];
    if (rawVal === undefined || rawVal === null || rawVal === '') {
      problems.push({
        field: feat.name,
        code: 'missing',
        message: `${feat.label} is required.`,
      });
      continue;
    }

    const numVal = Number(rawVal);
    if (isNaN(numVal)) {
      problems.push({
        field: feat.name,
        code: 'not_a_number',
        message: `${feat.label} must be a valid number.`,
      });
      continue;
    }

    if (numVal < feat.minimum || numVal > feat.maximum) {
      problems.push({
        field: feat.name,
        code: 'out_of_range',
        minimum: feat.minimum,
        maximum: feat.maximum,
        message: `${feat.label} must be between ${feat.minimum} and ${feat.maximum}${
          feat.unit ? ' ' + feat.unit : ''
        }, got ${numVal}.`,
      });
    }
  }

  if (problems.length > 0) {
    return {
      error: 'validation_failed',
      detail: 'One or more submitted values are missing or out of range.',
      problems,
    };
  }

  // Calculate score & contributions based on normalized deviation from typical
  let scoreDeviation = 0;
  const contributions = [];

  for (const feat of cond.features) {
    const val = Number(vals[feat.name]);
    const ref = feat.typical;
    const range = feat.maximum - feat.minimum || 1;

    let delta = 0;
    // Positive impact features
    if (
      ['Glucose', 'BMI', 'Age', 'Pregnancies', 'Insulin', 'RestingBP', 'Cholesterol', 'Oldpeak', 'Ca'].includes(feat.name) ||
      feat.group === 'Jitter' || feat.group === 'Shimmer' || feat.name === 'PPE' || feat.name === 'RPDE'
    ) {
      delta = ((val - ref) / range) * 0.45;
    } else if (['MaxHR', 'HNR', 'MDVP:Fo(Hz)'].includes(feat.name)) {
      delta = ((ref - val) / range) * 0.35;
    } else {
      delta = ((val - ref) / range) * 0.25;
    }

    const dir = delta > 0.01 ? 'increases' : delta < -0.01 ? 'decreases' : 'neutral';

    contributions.push({
      feature: feat.name,
      label: feat.label,
      unit: feat.unit,
      value: val,
      reference_value: ref,
      delta: Math.round(delta * 1000) / 1000,
      direction: dir as 'increases' | 'decreases' | 'neutral',
    });

    scoreDeviation += delta;
  }

  // Sort contributions by magnitude descending
  contributions.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

  // Determine baseline prevalence & thresholds
  let threshold = 0.2537;
  let elevated_from = 0.2537;
  let high_from = 0.6268;
  let baseline_prevalence = 0.349;

  if (conditionKey === 'heart') {
    threshold = 0.35;
    elevated_from = 0.35;
    high_from = 0.7;
    baseline_prevalence = 0.45;
  } else if (conditionKey === 'parkinsons') {
    threshold = 0.4;
    elevated_from = 0.4;
    high_from = 0.75;
    baseline_prevalence = 0.754;
  }

  const baseProb = threshold + scoreDeviation;
  const clampedProb = Math.max(0.01, Math.min(0.98, baseProb));
  const percent = Math.round(clampedProb * 1000) / 10;

  let band: 'low' | 'elevated' | 'high' = 'low';
  let headline = cond.negative_label;
  let guidance =
    'Calculated score is below the screening decision threshold. Continue routine care and health monitoring as clinically indicated.';

  if (clampedProb >= high_from) {
    band = 'high';
    headline = cond.positive_label + ' (High probability)';
    guidance =
      'Score is significantly above the screening threshold. Immediate confirmatory diagnostic testing and comprehensive specialist evaluation are recommended.';
  } else if (clampedProb >= elevated_from) {
    band = 'elevated';
    headline = cond.positive_label;
    guidance =
      'Score is above the screening threshold. Consider prioritizing this patient for confirmatory diagnostic laboratory testing or secondary evaluation.';
  }

  const topK = req.top_k || 6;

  return {
    condition: conditionKey,
    condition_name: cond.name,
    probability: Math.round(clampedProb * 1000) / 1000,
    percent,
    band,
    headline,
    guidance,
    flagged: clampedProb >= threshold,
    threshold,
    bands: { elevated_from, high_from },
    baseline_prevalence,
    model: {
      name:
        conditionKey === 'parkinsons'
          ? 'support_vector_classifier'
          : 'logistic_regression',
      calibration:
        conditionKey === 'parkinsons' ? 'platt_scaling' : 'isotonic',
      trained_at: '2026-07-27T08:00:00Z',
      evaluation_protocol:
        conditionKey === 'parkinsons' ? 'pooled_grouped_cv' : 'held_out_test',
      roc_auc:
        conditionKey === 'heart'
          ? 0.885
          : conditionKey === 'parkinsons'
          ? 0.82
          : 0.825,
      sensitivity:
        conditionKey === 'heart'
          ? 0.86
          : conditionKey === 'parkinsons'
          ? 0.88
          : 0.815,
      specificity:
        conditionKey === 'heart'
          ? 0.72
          : conditionKey === 'parkinsons'
          ? 0.65
          : 0.58,
    },
    contributions: contributions.slice(0, topK),
    explanation_note:
      'Contributions are measured one feature at a time against a population reference patient. They reflect the marginal contribution to probability delta, not additive absolute risks.',
    limitations: cond.limitations,
    disclaimer: MOCK_DISCLAIMER,
  };
}
