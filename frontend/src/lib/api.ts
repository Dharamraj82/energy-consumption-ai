export interface HealthResponse {
  status: "ok";
  service: string;
  version: string;
  model_loaded: boolean;
  dataset_available: boolean;
}

export interface FeatureSpec {
  name: string;
  data_type: string;
  unit: string;
  description: string;
  min_value: number;
  max_value: number | null;
  importance: number | null;
}

export interface MetricSet {
  mae: number;
  rmse: number;
  r2: number;
  mape: number;
}

export interface ModelInfoResponse {
  status: "ready" | "unavailable";
  prediction_available: boolean;
  model_name: string;
  framework: string;
  selection_criterion: string;
  target_column: string;
  target_description: string;
  target_unit: string;
  horizon: string;
  hyperparameters: Record<string, string | number>;
  artifact_size_mb: number | null;
  features: FeatureSpec[];
  split_counts: Record<string, number>;
  validation_metrics: Record<string, MetricSet>;
  test_metrics: Record<string, MetricSet>;
  limitations: string[];
  reason: string | null;
}

export interface PredictionFeatures {
  lag_1: number;
  lag_2: number;
  lag_3: number;
  lag_24: number;
  rolling_mean_3h: number;
  rolling_mean_24h: number;
  hour: number;
  day_of_week: number;
}

export interface ConfidenceBand {
  lower_kw: number;
  upper_kw: number;
  mae_margin_kw: number;
  basis: string;
}

export interface PredictionResponse {
  prediction_kw: number;
  unit: "kW";
  horizon: "next_1_hour";
  model_name: string;
  load_level: "low" | "moderate" | "high" | "peak";
  persistence_baseline_kw: number;
  delta_from_current_kw: number;
  confidence_band: ConfidenceBand;
  input_features: Record<string, number>;
  observation_timestamp: string | null;
  target_timestamp: string | null;
}

export interface HourlyDataPoint {
  timestamp: string;
  global_active_power_kw: number;
}

export interface DataSummaryResponse {
  dataset_name: string;
  location: string;
  unit: "kW";
  raw_minute_records: number;
  interpolated_missing_hours: number;
  hourly_observations: number;
  feature_samples: number;
  date_range: { start: string; end: string };
  power_stats_kw: {
    min_kw: number;
    max_kw: number;
    mean_kw: number;
    median_kw: number;
    std_kw: number;
    q25_kw: number;
    q75_kw: number;
    p95_kw: number;
  };
  chronological_splits: Array<{
    split: "train" | "validation" | "test";
    proportion_pct: number;
    samples: number;
    start_timestamp: string;
    end_timestamp: string;
  }>;
  hourly_profile: Array<{
    hour: number;
    mean_kw: number;
    min_kw: number;
    max_kw: number;
  }>;
  weekday_profile: Array<{
    day_of_week: number;
    day_name: string;
    mean_kw: number;
  }>;
}

export interface HourlyDataResponse {
  total_matching: number;
  offset: number;
  limit: number;
  step: number;
  returned: number;
  unit: "kW";
  records: HourlyDataPoint[];
}

export interface SampleWindowResponse {
  split: "train" | "validation" | "test";
  index: number;
  total_in_split: number;
  observation_timestamp: string;
  target_timestamp: string;
  actual_next_hour_kw: number;
  features: PredictionFeatures;
  history_24h: HourlyDataPoint[];
}

export interface BenchmarkModelEntry {
  model_key: string;
  display_name: string;
  validation_mae_kw: number | null;
  validation_rmse_kw: number | null;
  validation_r2: number | null;
  validation_mape_pct: number | null;
  test_mae_kw: number;
  test_rmse_kw: number;
  test_r2: number;
  test_mape_pct: number;
  mae_reduction_vs_persistence_pct: number;
  model_size_mb: number | null;
  is_selected: boolean;
  notes: string;
}

export interface ModelComparisonResponse {
  evaluation_samples: Record<string, number>;
  selection_criterion: string;
  models: BenchmarkModelEntry[];
}

export interface TuningTrialEntry {
  candidate_id: number;
  n_estimators: number;
  max_depth: string;
  min_samples_leaf: number;
  max_features: number;
  val_mae: number;
  val_rmse: number;
  val_r2: number;
  val_mape: number;
  fit_time_sec: number;
  is_best: boolean;
}

export interface TuningResultsResponse {
  total_candidates: number;
  best_candidate_id: number;
  best_hyperparameters: Record<string, string | number>;
  original_vs_tuned: Record<string, Record<string, MetricSet>>;
  trials: TuningTrialEntry[];
}

export interface TestPredictionPoint {
  timestamp: string;
  actual_kw: number;
  pred_tuned_rf_kw: number;
  pred_original_rf_kw: number | null;
  pred_linear_regression_kw: number | null;
  pred_persistence_kw: number | null;
  residual_tuned_rf_kw: number;
  absolute_error_tuned_rf_kw: number;
}

export interface TestPredictionsResponse {
  total_samples: number;
  offset: number;
  limit: number;
  step: number;
  returned: number;
  unit: "kW";
  summary: {
    mean_residual_kw: number;
    std_residual_kw: number;
    mae_kw: number;
    max_absolute_error_kw: number;
  };
  records: TestPredictionPoint[];
}

export interface FeatureImportanceResponse {
  model_name: string;
  method: string;
  features: Array<{
    feature: string;
    importance: number;
    importance_pct: number;
    description: string;
  }>;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const API_BASE = "/api/ml";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const payload = await res.json();
      if (typeof payload?.detail === "string") {
        detail = payload.detail;
      } else if (Array.isArray(payload?.detail) && payload.detail[0]?.msg) {
        detail = String(payload.detail[0].msg);
      }
    } catch {
      // Ignore parse failure on error body
    }
    throw new ApiError(detail, res.status);
  }

  return res.json() as Promise<T>;
}

export const mlApi = {
  getHealth: () => request<HealthResponse>("/health"),
  getModelInfo: () => request<ModelInfoResponse>("/model-info"),
  predict: (features: PredictionFeatures) =>
    request<PredictionResponse>("/predict", {
      method: "POST",
      body: JSON.stringify(features),
    }),
  predictFromHistory: (observation_timestamp: string, hourly_power_kw: number[]) =>
    request<PredictionResponse>("/predict/from-history", {
      method: "POST",
      body: JSON.stringify({ observation_timestamp, hourly_power_kw }),
    }),
  getDataSummary: () => request<DataSummaryResponse>("/data/summary"),
  getHourlyData: (params: {
    start?: string;
    end?: string;
    offset?: number;
    limit?: number;
    step?: number;
  }) => {
    const q = new URLSearchParams();
    if (params.start) q.set("start", params.start);
    if (params.end) q.set("end", params.end);
    if (params.offset !== undefined) q.set("offset", String(params.offset));
    if (params.limit !== undefined) q.set("limit", String(params.limit));
    if (params.step !== undefined) q.set("step", String(params.step));
    return request<HourlyDataResponse>(`/data/hourly?${q.toString()}`);
  },
  getSampleWindow: (split: "train" | "validation" | "test", index: number) =>
    request<SampleWindowResponse>(`/data/sample-window?split=${split}&index=${index}`),
  getModelComparison: () => request<ModelComparisonResponse>("/metrics/models"),
  getTuningResults: () => request<TuningResultsResponse>("/metrics/tuning"),
  getTestPredictions: (offset = 0, limit = 168, step = 1) =>
    request<TestPredictionsResponse>(
      `/metrics/predictions?offset=${offset}&limit=${limit}&step=${step}`
    ),
  getFeatureImportance: () => request<FeatureImportanceResponse>("/metrics/feature-importance"),
};
