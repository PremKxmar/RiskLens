export type InputMode = 'form' | 'vector';
export type FeatureKind = 'number' | 'integer' | 'categorical' | 'binary';
export type RiskBand = 'low' | 'elevated' | 'high';
export type DeltaDirection = 'increases' | 'decreases' | 'neutral';

export interface FeatureChoice {
  value: string | number;
  label: string;
}

export interface FeatureSchema {
  name: string;
  label: string;
  kind: FeatureKind;
  unit: string | null;
  minimum: number;
  maximum: number;
  typical: number;
  decimals: number;
  group: string;
  description: string;
  choices: FeatureChoice[];
}

export interface DatasetMeta {
  name: string;
  url: string;
  cohort: string;
  citation: string;
}

export interface ConditionSchema {
  key: string;
  name: string;
  short_name: string;
  outcome: string;
  summary: string;
  intended_use: string;
  limitations: string[];
  dataset: DatasetMeta;
  positive_label: string;
  negative_label: string;
  input_mode: InputMode;
  icon: 'droplet' | 'heart' | 'activity' | string;
  model_available: boolean;
  features: FeatureSchema[];
}

export interface ConditionsResponse {
  conditions: ConditionSchema[];
  disclaimer: string;
}

export interface PredictRequest {
  values: Record<string, number | string>;
  explain?: boolean;
  top_k?: number;
}

export interface Contribution {
  feature: string;
  label: string;
  unit: string | null;
  value: number | string;
  reference_value: number | string;
  delta: number;
  direction: DeltaDirection;
}

export interface ModelInfo {
  name: string;
  calibration: string;
  trained_at: string;
  evaluation_protocol: string;
  roc_auc: number;
  sensitivity: number;
  specificity: number;
}

export interface RiskBands {
  elevated_from: number;
  high_from: number;
}

export interface PredictResponse {
  condition: string;
  condition_name: string;
  probability: number; // 0..1
  percent: number; // e.g. 77.9
  band: RiskBand;
  headline: string;
  guidance: string;
  flagged: boolean;
  threshold: number;
  bands: RiskBands;
  baseline_prevalence: number;
  model: ModelInfo;
  contributions: Contribution[];
  explanation_note: string;
  limitations: string[];
  disclaimer: string;
}

export interface ValidationErrorProblem {
  field: string;
  code:
    | 'missing'
    | 'not_a_number'
    | 'not_finite'
    | 'out_of_range'
    | 'invalid_choice'
    | 'not_an_integer'
    | 'unknown_field'
    | string;
  minimum?: number;
  maximum?: number;
  message: string;
}

export interface ValidationErrorResponse {
  error: 'validation_failed' | string;
  detail: string;
  problems: ValidationErrorProblem[];
}

export interface ExampleRecord {
  label: string;
  actual_outcome: number; // 0 or 1
  model_probability: number;
  values: Record<string, number | string>;
  imputed_features?: string[];
}

export interface RocCurvePoint {
  fpr: number;
  tpr: number;
}

export interface CalibrationBin {
  mean_predicted: number;
  observed_rate: number;
  count: number;
  bin_lower: number;
  bin_upper: number;
}

export interface ConfusionMatrix {
  true_negative: number;
  false_positive: number;
  false_negative: number;
  true_positive: number;
}

export interface OperatingPoint {
  threshold: number;
  accuracy: number;
  sensitivity: number;
  specificity: number;
  precision: number;
  npv: number;
  f1: number;
  confusion_matrix: ConfusionMatrix;
}

export interface LeaderboardEntry {
  mean_roc_auc: number;
  std_roc_auc: number;
}

export interface LeakageProbe {
  model: string;
  ungrouped_cv_roc_auc: number;
  grouped_cv_roc_auc: number;
  inflation: number;
}

export interface LeakageCheck {
  /** Figures for the shipped model, flattened for convenience. */
  ungrouped_cv_roc_auc: number;
  grouped_cv_roc_auc: number;
  inflation: number;
  /**
   * The same measurement repeated across model families. Leakage severity
   * scales with model capacity, so a single pair of numbers understates or
   * overstates the problem depending on which model won selection.
   */
  by_model?: Record<string, LeakageProbe>;
}

export interface MetricsResponse {
  selected_model: string;
  calibration_method: string;
  n_rows: number;
  n_features: number;
  prevalence: number;
  threshold: number;
  evaluation_protocol: string;
  leaderboard: Record<string, LeaderboardEntry>;
  evaluation: {
    n_samples: number;
    roc_auc: number;
    average_precision: number;
    brier_score: number;
    /** The threshold RiskLens ships, tuned for sensitivity. */
    operating_point: OperatingPoint;
    /** The same model at max Youden's J, where a miss and a false alarm cost the same. */
    balanced_operating_point?: OperatingPoint;
    roc_curve: RocCurvePoint[];
    calibration: CalibrationBin[];
  };
  leakage_check?: LeakageCheck;
}

export interface HealthResponse {
  status: string;
  version: string;
  models: Record<string, { loaded: boolean }>;
}
