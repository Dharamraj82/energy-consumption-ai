"""Pydantic request and response schemas for the Energy Consumption Prediction API."""

import math
from datetime import datetime
from typing import Dict, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator


def _check_finite(value: float, field_name: str) -> float:
    if not math.isfinite(value):
        raise ValueError(f"Field '{field_name}' must be a finite number.")
    return float(value)


class HealthResponse(BaseModel):
    """Service liveness and artifact readiness summary."""

    status: Literal["ok"]
    service: str
    version: str
    model_loaded: bool
    dataset_available: bool


class FeatureSpec(BaseModel):
    """Specification and learned importance for a single model input feature."""

    name: str
    data_type: str
    unit: str
    description: str
    min_value: float
    max_value: Optional[float] = None
    importance: Optional[float] = None


class MetricSet(BaseModel):
    """Standard regression metrics for a single evaluation partition."""

    mae: float
    rmse: float
    r2: float
    mape: float


class ModelInfoResponse(BaseModel):
    """Safe model metadata and verification metrics without internal file paths."""

    status: Literal["ready", "unavailable"]
    prediction_available: bool
    model_name: str
    framework: str
    selection_criterion: str
    target_column: str
    target_description: str
    target_unit: str
    horizon: str
    hyperparameters: Dict[str, object]
    artifact_size_mb: Optional[float] = None
    features: List[FeatureSpec] = Field(default_factory=list)
    split_counts: Dict[str, int] = Field(default_factory=dict)
    validation_metrics: Dict[str, MetricSet] = Field(default_factory=dict)
    test_metrics: Dict[str, MetricSet] = Field(default_factory=dict)
    limitations: List[str] = Field(default_factory=list)
    reason: Optional[str] = None


class PredictionRequest(BaseModel):
    """Exact 8 leak-free features required for next-hour power prediction."""

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "lag_1": 1.25,
                "lag_2": 1.10,
                "lag_3": 1.05,
                "lag_24": 1.30,
                "rolling_mean_3h": 1.13,
                "rolling_mean_24h": 1.22,
                "hour": 18,
                "day_of_week": 2,
            }
        }
    )

    lag_1: float = Field(..., ge=0.0, description="Current observed hourly mean power at hour t (kW)")
    lag_2: float = Field(..., ge=0.0, description="Observed hourly mean power at hour t-1 (kW)")
    lag_3: float = Field(..., ge=0.0, description="Observed hourly mean power at hour t-2 (kW)")
    lag_24: float = Field(..., ge=0.0, description="Observed hourly mean power 24h before target, t-23 (kW)")
    rolling_mean_3h: float = Field(..., ge=0.0, description="Rolling 3-hour mean power up to hour t (kW)")
    rolling_mean_24h: float = Field(..., ge=0.0, description="Rolling 24-hour mean power up to hour t (kW)")
    hour: int = Field(..., ge=0, le=23, description="Hour of observation timestamp t (0-23)")
    day_of_week: int = Field(..., ge=0, le=6, description="Day of week of observation t (0=Monday, 6=Sunday)")

    @field_validator(
        "lag_1",
        "lag_2",
        "lag_3",
        "lag_24",
        "rolling_mean_3h",
        "rolling_mean_24h",
    )
    @classmethod
    def validate_finite_power(cls, value: float, info) -> float:
        return _check_finite(value, info.field_name)


class HistoryPredictionRequest(BaseModel):
    """Predict next-hour consumption directly from at least 24 recent hourly readings."""

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "observation_timestamp": "2010-11-26T18:00:00",
                "hourly_power_kw": [
                    1.15, 0.92, 0.78, 0.64, 0.58, 0.55,
                    0.62, 0.89, 1.34, 1.48, 1.41, 1.29,
                    1.38, 1.22, 1.11, 1.05, 1.18, 1.27,
                    1.35, 1.42, 1.28, 1.05, 1.10, 1.25,
                ],
            }
        }
    )

    observation_timestamp: datetime = Field(
        ...,
        description="Timestamp of the most recent observation hour t (the final item in hourly_power_kw).",
    )
    hourly_power_kw: List[float] = Field(
        ...,
        min_length=24,
        max_length=720,
        description="Chronological hourly Global_active_power readings (oldest to newest, at least 24 hours).",
    )

    @field_validator("hourly_power_kw")
    @classmethod
    def validate_history_values(cls, values: List[float]) -> List[float]:
        cleaned: List[float] = []
        for idx, val in enumerate(values):
            fval = _check_finite(val, f"hourly_power_kw[{idx}]")
            if fval < 0:
                raise ValueError(f"hourly_power_kw[{idx}] cannot be negative.")
            cleaned.append(fval)
        return cleaned


class ConfidenceBand(BaseModel):
    """Indicative error band around point forecast based on held-out test MAE."""

    lower_kw: float
    upper_kw: float
    mae_margin_kw: float
    basis: str


class PredictionResponse(BaseModel):
    """Next-hour electricity consumption forecast response."""

    prediction_kw: float
    unit: Literal["kW"]
    horizon: Literal["next_1_hour"]
    model_name: str
    load_level: Literal["low", "moderate", "high", "peak"]
    persistence_baseline_kw: float
    delta_from_current_kw: float
    confidence_band: ConfidenceBand
    input_features: Dict[str, float]
    observation_timestamp: Optional[str] = None
    target_timestamp: Optional[str] = None


class BatchPredictionRequest(BaseModel):
    """Batch inference payload for up to 500 feature vectors."""

    items: List[PredictionRequest] = Field(..., min_length=1, max_length=500)


class BatchPredictionResponse(BaseModel):
    """Batch inference results."""

    predictions: List[PredictionResponse]
    count: int
    unit: Literal["kW"]
    horizon: Literal["next_1_hour"]


class PowerStats(BaseModel):
    min_kw: float
    max_kw: float
    mean_kw: float
    median_kw: float
    std_kw: float
    q25_kw: float
    q75_kw: float
    p95_kw: float


class SplitBoundary(BaseModel):
    split: Literal["train", "validation", "test"]
    proportion_pct: int
    samples: int
    start_timestamp: str
    end_timestamp: str


class HourlyProfilePoint(BaseModel):
    hour: int
    mean_kw: float
    min_kw: float
    max_kw: float


class WeekdayProfilePoint(BaseModel):
    day_of_week: int
    day_name: str
    mean_kw: float


class DataSummaryResponse(BaseModel):
    """Overview statistics and diurnal/weekly profiles from hourly UCI data."""

    dataset_name: str
    location: str
    unit: Literal["kW"]
    raw_minute_records: int
    interpolated_missing_hours: int
    hourly_observations: int
    feature_samples: int
    date_range: Dict[str, str]
    power_stats_kw: PowerStats
    chronological_splits: List[SplitBoundary]
    hourly_profile: List[HourlyProfilePoint]
    weekday_profile: List[WeekdayProfilePoint]


class HourlyDataPoint(BaseModel):
    timestamp: str
    global_active_power_kw: float


class HourlyDataResponse(BaseModel):
    """Paginated/downsampled historical hourly consumption series."""

    total_matching: int
    offset: int
    limit: int
    step: int
    returned: int
    unit: Literal["kW"]
    records: List[HourlyDataPoint]


class SampleWindowResponse(BaseModel):
    """Real 24-hour historical window with pre-computed 8 features and ground-truth target."""

    split: Literal["train", "validation", "test"]
    index: int
    total_in_split: int
    observation_timestamp: str
    target_timestamp: str
    actual_next_hour_kw: float
    features: PredictionRequest
    history_24h: List[HourlyDataPoint]


class BenchmarkModelEntry(BaseModel):
    model_key: str
    display_name: str
    validation_mae_kw: Optional[float] = None
    validation_rmse_kw: Optional[float] = None
    validation_r2: Optional[float] = None
    validation_mape_pct: Optional[float] = None
    test_mae_kw: float
    test_rmse_kw: float
    test_r2: float
    test_mape_pct: float
    mae_reduction_vs_persistence_pct: float
    model_size_mb: Optional[float] = None
    is_selected: bool
    notes: str


class ModelComparisonResponse(BaseModel):
    evaluation_samples: Dict[str, int]
    selection_criterion: str
    models: List[BenchmarkModelEntry]


class TuningTrialEntry(BaseModel):
    candidate_id: int
    n_estimators: int
    max_depth: str
    min_samples_leaf: int
    max_features: float
    val_mae: float
    val_rmse: float
    val_r2: float
    val_mape: float
    fit_time_sec: float
    is_best: bool


class TuningResultsResponse(BaseModel):
    total_candidates: int
    best_candidate_id: int
    best_hyperparameters: Dict[str, object]
    original_vs_tuned: Dict[str, Dict[str, MetricSet]]
    trials: List[TuningTrialEntry]


class TestPredictionPoint(BaseModel):
    timestamp: str
    actual_kw: float
    pred_tuned_rf_kw: float
    pred_original_rf_kw: Optional[float] = None
    pred_linear_regression_kw: Optional[float] = None
    pred_persistence_kw: Optional[float] = None
    residual_tuned_rf_kw: float
    absolute_error_tuned_rf_kw: float


class TestPredictionsResponse(BaseModel):
    total_samples: int
    offset: int
    limit: int
    step: int
    returned: int
    unit: Literal["kW"]
    summary: Dict[str, float]
    records: List[TestPredictionPoint]


class FeatureImportanceItem(BaseModel):
    feature: str
    importance: float
    importance_pct: float
    description: str


class FeatureImportanceResponse(BaseModel):
    model_name: str
    method: str
    features: List[FeatureImportanceItem]
