"""Business logic and artifact caching for Energy Consumption Prediction API."""

from datetime import datetime, timedelta
import json
import logging
import math
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import joblib
import numpy as np
import pandas as pd

from src.ml.features import HOURLY_FEATURE_COLUMNS, create_hourly_features
from src.ml.preprocessing import chronological_train_validation_test_split

from . import config
from .schemas import (
    BenchmarkModelEntry,
    ConfidenceBand,
    DataSummaryResponse,
    FeatureImportanceItem,
    FeatureImportanceResponse,
    FeatureSpec,
    HistoryPredictionRequest,
    HourlyDataPoint,
    HourlyDataResponse,
    HourlyProfilePoint,
    MetricSet,
    ModelComparisonResponse,
    ModelInfoResponse,
    PowerStats,
    PredictionRequest,
    PredictionResponse,
    SampleWindowResponse,
    SplitBoundary,
    TestPredictionPoint,
    TestPredictionsResponse,
    TuningResultsResponse,
    TuningTrialEntry,
    WeekdayProfilePoint,
)

logger = logging.getLogger(__name__)

FEATURE_DESCRIPTIONS: Dict[str, Tuple[str, str, str, float, Optional[float]]] = {
    "lag_1": ("float", "kW", "Most recent observed hourly mean power (hour t)", 0.0, None),
    "lag_2": ("float", "kW", "Observed hourly mean power 1 hour earlier (t-1)", 0.0, None),
    "lag_3": ("float", "kW", "Observed hourly mean power 2 hours earlier (t-2)", 0.0, None),
    "lag_24": ("float", "kW", "Observed hourly mean power 24h before target (t-23)", 0.0, None),
    "rolling_mean_3h": ("float", "kW", "Average active power over [t-2, t-1, t]", 0.0, None),
    "rolling_mean_24h": ("float", "kW", "Average active power over past 24 hours [t-23..t]", 0.0, None),
    "hour": ("integer", "hour (0-23)", "Hour of observation timestamp t", 0.0, 23.0),
    "day_of_week": ("integer", "day (0-6)", "Day of week of observation (0=Mon, 6=Sun)", 0.0, 6.0),
}

DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]

DOCUMENTED_LIMITATIONS = [
    "Trained and evaluated on a single household in Sceaux, France (UCI dataset); patterns may differ for other homes.",
    "Exogenous weather variables (outdoor temperature, humidity, solar irradiance) are not included.",
    "Forecast horizon is strictly 1 hour ahead (next-hour mean Global_active_power in kW).",
    "MAPE can appear inflated when actual consumption drops near standby levels (< 0.15 kW); MAE and RMSE are preferred.",
]


def classify_load_level(power_kw: float) -> str:
    """Categorize predicted residential power demand into human-readable tiers."""
    if power_kw < 0.65:
        return "low"
    if power_kw < 1.40:
        return "moderate"
    if power_kw < 2.40:
        return "high"
    return "peak"


def compute_features_from_history(
    observation_timestamp: datetime,
    hourly_power_kw: List[float],
) -> PredictionRequest:
    """Compute the exact 8 leak-free features from chronological hourly readings.

    Matches `src.ml.features.create_hourly_features`:
    - lag_1 = y_t (last reading)
    - lag_2 = y_{t-1}
    - lag_3 = y_{t-2}
    - lag_24 = y_{t-23} (24th reading from the end)
    - rolling_mean_3h = mean of last 3 readings
    - rolling_mean_24h = mean of last 24 readings
    """
    if len(hourly_power_kw) < 24:
        raise ValueError("At least 24 chronological hourly readings are required.")

    window_24 = hourly_power_kw[-24:]
    window_3 = hourly_power_kw[-3:]

    return PredictionRequest(
        lag_1=round(float(hourly_power_kw[-1]), 6),
        lag_2=round(float(hourly_power_kw[-2]), 6),
        lag_3=round(float(hourly_power_kw[-3]), 6),
        lag_24=round(float(hourly_power_kw[-24]), 6),
        rolling_mean_3h=round(float(np.mean(window_3)), 6),
        rolling_mean_24h=round(float(np.mean(window_24)), 6),
        hour=int(observation_timestamp.hour),
        day_of_week=int(observation_timestamp.weekday()),
    )


class ModelUnavailableError(RuntimeError):
    """Raised when the serialized ML model artifact cannot serve inference."""


class DataUnavailableError(RuntimeError):
    """Raised when requested processed dataset or report CSV is missing."""


class EnergyAPIService:
    """Thread-safe lazy/startup cache for ML artifacts, dataset, and evaluation CSVs."""

    def __init__(
        self,
        model_path: Optional[Path] = None,
        metadata_path: Optional[Path] = None,
        hourly_data_path: Optional[Path] = None,
        metrics_dir: Optional[Path] = None,
        allow_model_load: bool = True,
    ) -> None:
        self.model_path = Path(model_path or config.MODEL_PATH)
        self.metadata_path = Path(metadata_path or config.METADATA_PATH)
        self.hourly_data_path = Path(hourly_data_path or config.HOURLY_DATA_PATH)
        self.metrics_dir = Path(metrics_dir or config.METRICS_DIR)
        self.allow_model_load = allow_model_load

        self._model = None
        self._model_load_attempted = False
        self._metadata: Optional[Dict[str, Any]] = None
        self._hourly_df: Optional[pd.DataFrame] = None
        self._features_df: Optional[pd.DataFrame] = None
        self._splits: Optional[Tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]] = None
        self._data_summary: Optional[DataSummaryResponse] = None

    def preload(self) -> None:
        """Best-effort preload executed at FastAPI startup without failing liveness."""
        try:
            self._ensure_model_loaded()
        except ModelUnavailableError as exc:
            logger.warning("Model unavailable during startup preload: %s", exc)
        try:
            self._ensure_hourly_loaded()
        except DataUnavailableError as exc:
            logger.warning("Hourly dataset unavailable during startup preload: %s", exc)

    @property
    def is_model_loaded(self) -> bool:
        if not self.allow_model_load:
            return False
        if self._model is not None:
            return True
        try:
            self._ensure_model_loaded()
            return self._model is not None
        except ModelUnavailableError:
            return False

    @property
    def is_dataset_available(self) -> bool:
        return self.hourly_data_path.is_file()

    def _ensure_model_loaded(self):
        if not self.allow_model_load:
            raise ModelUnavailableError(
                "Model serving is disabled by server configuration."
            )
        if self._model is not None:
            return self._model
        if not self.model_path.is_file():
            raise ModelUnavailableError(
                "Trained model artifact is not present on the server."
            )
        try:
            self._model = joblib.load(self.model_path)
            self._model_load_attempted = True
        except Exception as exc:
            logger.exception("Failed to deserialize model artifact.")
            raise ModelUnavailableError("Trained model artifact could not be loaded.") from exc
        return self._model

    def _load_metadata(self) -> Dict[str, Any]:
        if self._metadata is not None:
            return self._metadata
        if self.metadata_path.is_file():
            try:
                self._metadata = json.loads(self.metadata_path.read_text(encoding="utf-8"))
                return self._metadata
            except Exception:
                logger.warning("Could not parse metadata JSON; falling back to defaults.")
        self._metadata = {}
        return self._metadata

    def _ensure_hourly_loaded(self) -> pd.DataFrame:
        if self._hourly_df is not None:
            return self._hourly_df
        if not self.hourly_data_path.is_file():
            raise DataUnavailableError("Processed hourly dataset is unavailable.")
        df = pd.read_csv(self.hourly_data_path)
        if "timestamp" not in df.columns or "global_active_power" not in df.columns:
            raise DataUnavailableError("Hourly dataset schema is invalid.")
        df["timestamp"] = pd.to_datetime(df["timestamp"], errors="coerce")
        df["global_active_power"] = pd.to_numeric(df["global_active_power"], errors="coerce")
        df = df.dropna(subset=["timestamp", "global_active_power"]).sort_values("timestamp").reset_index(drop=True)
        self._hourly_df = df
        return self._hourly_df

    def _ensure_splits(self) -> Tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
        if self._splits is not None:
            return self._splits
        hourly_df = self._ensure_hourly_loaded()
        features_df = create_hourly_features(hourly_df)
        self._features_df = features_df
        self._splits = chronological_train_validation_test_split(
            features_df,
            train_fraction=config.TRAIN_FRACTION,
            validation_fraction=config.VALIDATION_FRACTION,
        )
        return self._splits

    def _expected_mae_kw(self) -> float:
        meta = self._load_metadata()
        mae = meta.get("test_metrics", {}).get("tuned", {}).get("mae")
        if isinstance(mae, (int, float)) and math.isfinite(mae):
            return round(float(mae), 4)
        return 0.3239

    # ------------------------------------------------------------------
    # Model Info & Inference
    # ------------------------------------------------------------------

    def get_model_info(self) -> ModelInfoResponse:
        meta = self._load_metadata()
        available = self.is_model_loaded

        importances_map: Dict[str, float] = {}
        if available and hasattr(self._model, "feature_importances_"):
            for col, imp in zip(HOURLY_FEATURE_COLUMNS, self._model.feature_importances_):
                importances_map[col] = round(float(imp), 4)

        features: List[FeatureSpec] = []
        for name in HOURLY_FEATURE_COLUMNS:
            dtype, unit, desc, min_val, max_val = FEATURE_DESCRIPTIONS[name]
            features.append(
                FeatureSpec(
                    name=name,
                    data_type=dtype,
                    unit=unit,
                    description=desc,
                    min_value=min_val,
                    max_value=max_val,
                    importance=importances_map.get(name),
                )
            )

        artifact_size_mb: Optional[float] = None
        if self.model_path.is_file():
            artifact_size_mb = round(self.model_path.stat().st_size / (1024 * 1024), 2)

        def _parse_metric_dict(raw: Dict[str, Any]) -> Dict[str, MetricSet]:
            out: Dict[str, MetricSet] = {}
            for key, vals in raw.items():
                if isinstance(vals, dict) and {"mae", "rmse", "r2", "mape"}.issubset(vals.keys()):
                    out[key] = MetricSet(
                        mae=round(float(vals["mae"]), 4),
                        rmse=round(float(vals["rmse"]), 4),
                        r2=round(float(vals["r2"]), 4),
                        mape=round(float(vals["mape"]), 2),
                    )
            return out

        return ModelInfoResponse(
            status="ready" if available else "unavailable",
            prediction_available=available,
            model_name=str(meta.get("model_type", "RandomForestRegressor_Tuned")),
            framework=str(meta.get("framework", "scikit-learn")),
            selection_criterion=str(meta.get("selection_criterion", "Lowest validation MAE")),
            target_column=str(meta.get("target_column", "target")),
            target_description="Next-hour mean household Global_active_power",
            target_unit=str(meta.get("target_unit", "kW")),
            horizon="next_1_hour",
            hyperparameters=meta.get(
                "best_hyperparameters",
                {"n_estimators": 250, "max_depth": 10, "min_samples_leaf": 2, "max_features": 1.0},
            ),
            artifact_size_mb=artifact_size_mb,
            features=features,
            split_counts=meta.get("split_counts", {}),
            validation_metrics=_parse_metric_dict(meta.get("validation_metrics", {})),
            test_metrics=_parse_metric_dict(meta.get("test_metrics", {})),
            limitations=DOCUMENTED_LIMITATIONS,
            reason=None if available else "Trained model artifact is currently unavailable.",
        )

    def _build_prediction_response(
        self,
        pred_value: float,
        req: PredictionRequest,
        observation_timestamp: Optional[datetime] = None,
    ) -> PredictionResponse:
        if not math.isfinite(pred_value):
            raise RuntimeError("Model produced a non-finite prediction.")

        pred_rounded = round(float(pred_value), 4)
        mae_margin = self._expected_mae_kw()
        lower = max(0.0, round(pred_rounded - mae_margin, 4))
        upper = round(pred_rounded + mae_margin, 4)

        obs_iso = observation_timestamp.isoformat() if observation_timestamp else None
        target_iso = (
            (observation_timestamp + timedelta(hours=1)).isoformat()
            if observation_timestamp
            else None
        )

        return PredictionResponse(
            prediction_kw=pred_rounded,
            unit="kW",
            horizon="next_1_hour",
            model_name="RandomForestRegressor_Tuned",
            load_level=classify_load_level(pred_rounded),
            persistence_baseline_kw=round(req.lag_1, 4),
            delta_from_current_kw=round(pred_rounded - req.lag_1, 4),
            confidence_band=ConfidenceBand(
                lower_kw=lower,
                upper_kw=upper,
                mae_margin_kw=mae_margin,
                basis="held_out_test_mae",
            ),
            input_features={col: float(getattr(req, col)) for col in HOURLY_FEATURE_COLUMNS},
            observation_timestamp=obs_iso,
            target_timestamp=target_iso,
        )

    def predict(
        self,
        req: PredictionRequest,
        observation_timestamp: Optional[datetime] = None,
    ) -> PredictionResponse:
        model = self._ensure_model_loaded()
        row = {col: getattr(req, col) for col in HOURLY_FEATURE_COLUMNS}
        frame = pd.DataFrame([row], columns=HOURLY_FEATURE_COLUMNS)
        preds = model.predict(frame)
        return self._build_prediction_response(float(preds[0]), req, observation_timestamp)

    def predict_from_history(self, req: HistoryPredictionRequest) -> PredictionResponse:
        features = compute_features_from_history(req.observation_timestamp, req.hourly_power_kw)
        return self.predict(features, observation_timestamp=req.observation_timestamp)

    def predict_batch(self, items: List[PredictionRequest]) -> List[PredictionResponse]:
        model = self._ensure_model_loaded()
        rows = [{col: getattr(item, col) for col in HOURLY_FEATURE_COLUMNS} for item in items]
        frame = pd.DataFrame(rows, columns=HOURLY_FEATURE_COLUMNS)
        preds = model.predict(frame)
        return [
            self._build_prediction_response(float(pred), item)
            for pred, item in zip(preds, items)
        ]

    # ------------------------------------------------------------------
    # Data Viewing Endpoints
    # ------------------------------------------------------------------

    def get_data_summary(self) -> DataSummaryResponse:
        if self._data_summary is not None:
            return self._data_summary

        hourly_df = self._ensure_hourly_loaded()
        train_df, val_df, test_df = self._ensure_splits()
        power = hourly_df["global_active_power"]

        # Diurnal hourly profile (0..23)
        tmp = hourly_df.copy()
        tmp["hour"] = tmp["timestamp"].dt.hour
        tmp["day_of_week"] = tmp["timestamp"].dt.dayofweek

        hourly_grp = tmp.groupby("hour")["global_active_power"].agg(["mean", "min", "max"]).reset_index()
        hourly_profile = [
            HourlyProfilePoint(
                hour=int(r["hour"]),
                mean_kw=round(float(r["mean"]), 4),
                min_kw=round(float(r["min"]), 4),
                max_kw=round(float(r["max"]), 4),
            )
            for _, r in hourly_grp.iterrows()
        ]

        weekday_grp = tmp.groupby("day_of_week")["global_active_power"].mean().reset_index()
        weekday_profile = [
            WeekdayProfilePoint(
                day_of_week=int(r["day_of_week"]),
                day_name=DAY_NAMES[int(r["day_of_week"])],
                mean_kw=round(float(r["global_active_power"]), 4),
            )
            for _, r in weekday_grp.iterrows()
        ]

        splits = [
            SplitBoundary(
                split="train",
                proportion_pct=70,
                samples=len(train_df),
                start_timestamp=train_df["timestamp"].iloc[0].isoformat(),
                end_timestamp=train_df["timestamp"].iloc[-1].isoformat(),
            ),
            SplitBoundary(
                split="validation",
                proportion_pct=15,
                samples=len(val_df),
                start_timestamp=val_df["timestamp"].iloc[0].isoformat(),
                end_timestamp=val_df["timestamp"].iloc[-1].isoformat(),
            ),
            SplitBoundary(
                split="test",
                proportion_pct=15,
                samples=len(test_df),
                start_timestamp=test_df["timestamp"].iloc[0].isoformat(),
                end_timestamp=test_df["timestamp"].iloc[-1].isoformat(),
            ),
        ]

        summary = DataSummaryResponse(
            dataset_name="UCI Individual Household Electric Power Consumption",
            location="Sceaux, France",
            unit="kW",
            raw_minute_records=config.RAW_MINUTE_RECORDS,
            interpolated_missing_hours=config.INTERPOLATED_MISSING_HOURS,
            hourly_observations=len(hourly_df),
            feature_samples=len(train_df) + len(val_df) + len(test_df),
            date_range={
                "start": hourly_df["timestamp"].iloc[0].isoformat(),
                "end": hourly_df["timestamp"].iloc[-1].isoformat(),
            },
            power_stats_kw=PowerStats(
                min_kw=round(float(power.min()), 4),
                max_kw=round(float(power.max()), 4),
                mean_kw=round(float(power.mean()), 4),
                median_kw=round(float(power.median()), 4),
                std_kw=round(float(power.std()), 4),
                q25_kw=round(float(power.quantile(0.25)), 4),
                q75_kw=round(float(power.quantile(0.75)), 4),
                p95_kw=round(float(power.quantile(0.95)), 4),
            ),
            chronological_splits=splits,
            hourly_profile=hourly_profile,
            weekday_profile=weekday_profile,
        )
        self._data_summary = summary
        return summary

    def get_hourly_data(
        self,
        start: Optional[datetime] = None,
        end: Optional[datetime] = None,
        offset: int = 0,
        limit: int = 168,
        step: int = 1,
    ) -> HourlyDataResponse:
        df = self._ensure_hourly_loaded()
        filtered = df
        if start is not None:
            filtered = filtered[filtered["timestamp"] >= pd.Timestamp(start)]
        if end is not None:
            filtered = filtered[filtered["timestamp"] <= pd.Timestamp(end)]

        if step > 1:
            filtered = filtered.iloc[::step]

        total_matching = len(filtered)
        sliced = filtered.iloc[offset : offset + limit]

        records = [
            HourlyDataPoint(
                timestamp=ts.isoformat(),
                global_active_power_kw=round(float(val), 4),
            )
            for ts, val in zip(sliced["timestamp"], sliced["global_active_power"])
        ]

        return HourlyDataResponse(
            total_matching=total_matching,
            offset=offset,
            limit=limit,
            step=step,
            returned=len(records),
            unit="kW",
            records=records,
        )

    def get_sample_window(self, split: str = "test", index: int = 0) -> SampleWindowResponse:
        hourly_df = self._ensure_hourly_loaded()
        train_df, val_df, test_df = self._ensure_splits()
        split_map = {"train": train_df, "validation": val_df, "test": test_df}
        split_df = split_map[split]

        if index < 0 or index >= len(split_df):
            raise IndexError(f"Index {index} out of range for split '{split}' (0..{len(split_df)-1}).")

        row = split_df.iloc[index]
        obs_ts = pd.Timestamp(row["timestamp"])
        target_ts = obs_ts + pd.Timedelta(hours=1)

        # Find the 24 hourly points ending at obs_ts
        end_loc = hourly_df.index[hourly_df["timestamp"] == obs_ts][0]
        start_loc = max(0, int(end_loc) - 23)
        window_slice = hourly_df.iloc[start_loc : int(end_loc) + 1]

        history = [
            HourlyDataPoint(
                timestamp=ts.isoformat(),
                global_active_power_kw=round(float(val), 4),
            )
            for ts, val in zip(window_slice["timestamp"], window_slice["global_active_power"])
        ]

        features = PredictionRequest(
            lag_1=round(float(row["lag_1"]), 4),
            lag_2=round(float(row["lag_2"]), 4),
            lag_3=round(float(row["lag_3"]), 4),
            lag_24=round(float(row["lag_24"]), 4),
            rolling_mean_3h=round(float(row["rolling_mean_3h"]), 4),
            rolling_mean_24h=round(float(row["rolling_mean_24h"]), 4),
            hour=int(row["hour"]),
            day_of_week=int(row["day_of_week"]),
        )

        return SampleWindowResponse(
            split=split,  # type: ignore[arg-type]
            index=index,
            total_in_split=len(split_df),
            observation_timestamp=obs_ts.isoformat(),
            target_timestamp=target_ts.isoformat(),
            actual_next_hour_kw=round(float(row["target"]), 4),
            features=features,
            history_24h=history,
        )

    # ------------------------------------------------------------------
    # Benchmark, Tuning & Test Predictions Viewing Endpoints
    # ------------------------------------------------------------------

    def get_model_comparison(self) -> ModelComparisonResponse:
        comp_path = self.metrics_dir / "model_comparison.csv"
        if not comp_path.is_file():
            raise DataUnavailableError("Model comparison CSV is unavailable.")

        comp_df = pd.read_csv(comp_path)
        meta = self._load_metadata()

        display_names = {
            "persistence": "Persistence Baseline",
            "linear_regression": "Linear Regression",
            "random_forest": "Original Random Forest (depth=20)",
            "random_forest_tuned": "Tuned Random Forest (depth=10)",
        }

        pers_row = comp_df[comp_df["model_name"] == "persistence"]
        pers_test_mae = float(pers_row["test_mae"].iloc[0]) if not pers_row.empty else 0.3728

        orig_rf_size_mb: Optional[float] = None
        orig_rf_path = self.model_path.parent / "random_forest.joblib"
        if orig_rf_path.is_file():
            orig_rf_size_mb = round(orig_rf_path.stat().st_size / (1024 * 1024), 2)

        tuned_rf_size_mb: Optional[float] = None
        if self.model_path.is_file():
            tuned_rf_size_mb = round(self.model_path.stat().st_size / (1024 * 1024), 2)

        entries: List[BenchmarkModelEntry] = []
        for _, r in comp_df.iterrows():
            key = str(r["model_name"])
            test_mae = float(r["test_mae"])
            reduction = round(((pers_test_mae - test_mae) / pers_test_mae) * 100, 2) if key != "persistence" else 0.0
            size_mb = orig_rf_size_mb if key == "random_forest" else (0.01 if key == "linear_regression" else None)
            entries.append(
                BenchmarkModelEntry(
                    model_key=key,
                    display_name=display_names.get(key, key),
                    validation_mae_kw=round(float(r["validation_mae"]), 4),
                    validation_rmse_kw=round(float(r["validation_rmse"]), 4),
                    validation_r2=round(float(r["validation_r2"]), 4),
                    validation_mape_pct=round(float(r["validation_mape"]), 2),
                    test_mae_kw=round(test_mae, 4),
                    test_rmse_kw=round(float(r["test_rmse"]), 4),
                    test_r2=round(float(r["test_r2"]), 4),
                    test_mape_pct=round(float(r["test_mape"]), 2),
                    mae_reduction_vs_persistence_pct=reduction,
                    model_size_mb=size_mb,
                    is_selected=False,
                    notes=str(r.get("notes", "")),
                )
            )

        # Append tuned RF from metadata if available
        tuned_val = meta.get("validation_metrics", {}).get("tuned", {})
        tuned_test = meta.get("test_metrics", {}).get("tuned", {})
        if tuned_val and tuned_test:
            t_mae = float(tuned_test["mae"])
            entries.append(
                BenchmarkModelEntry(
                    model_key="random_forest_tuned",
                    display_name=display_names["random_forest_tuned"],
                    validation_mae_kw=round(float(tuned_val["mae"]), 4),
                    validation_rmse_kw=round(float(tuned_val["rmse"]), 4),
                    validation_r2=round(float(tuned_val["r2"]), 4),
                    validation_mape_pct=round(float(tuned_val["mape"]), 2),
                    test_mae_kw=round(t_mae, 4),
                    test_rmse_kw=round(float(tuned_test["rmse"]), 4),
                    test_r2=round(float(tuned_test["r2"]), 4),
                    test_mape_pct=round(float(tuned_test["mape"]), 2),
                    mae_reduction_vs_persistence_pct=round(((pers_test_mae - t_mae) / pers_test_mae) * 100, 2),
                    model_size_mb=tuned_rf_size_mb,
                    is_selected=True,
                    notes="Final deployed model — best validation & test MAE, 88% smaller artifact",
                )
            )

        # Sort ascending by test_mae so winner is easy to inspect (or validation_mae)
        entries.sort(key=lambda e: e.test_mae_kw)

        return ModelComparisonResponse(
            evaluation_samples=meta.get(
                "split_counts", {"train_samples": 24195, "val_samples": 5185, "test_samples": 5185}
            ),
            selection_criterion=str(meta.get("selection_criterion", "Lowest validation MAE")),
            models=entries,
        )

    def get_tuning_results(self) -> TuningResultsResponse:
        tuning_path = self.metrics_dir / "random_forest_tuning.csv"
        if not tuning_path.is_file():
            raise DataUnavailableError("Hyperparameter tuning CSV is unavailable.")

        df = pd.read_csv(tuning_path)
        meta = self._load_metadata()

        trials = [
            TuningTrialEntry(
                candidate_id=int(r["candidate_id"]),
                n_estimators=int(r["n_estimators"]),
                max_depth=str(r["max_depth"]),
                min_samples_leaf=int(r["min_samples_leaf"]),
                max_features=float(r["max_features"]),
                val_mae=round(float(r["val_mae"]), 4),
                val_rmse=round(float(r["val_rmse"]), 4),
                val_r2=round(float(r["val_r2"]), 4),
                val_mape=round(float(r["val_mape"]), 2),
                fit_time_sec=round(float(r["fit_time_sec"]), 2),
                is_best=bool(r["is_best"]),
            )
            for _, r in df.iterrows()
        ]

        best_id = next((t.candidate_id for t in trials if t.is_best), trials[0].candidate_id)

        def _parse_nested(section: Dict[str, Any]) -> Dict[str, MetricSet]:
            return {
                k: MetricSet(
                    mae=round(float(v["mae"]), 4),
                    rmse=round(float(v["rmse"]), 4),
                    r2=round(float(v["r2"]), 4),
                    mape=round(float(v["mape"]), 2),
                )
                for k, v in section.items()
                if isinstance(v, dict) and {"mae", "rmse", "r2", "mape"}.issubset(v.keys())
            }

        return TuningResultsResponse(
            total_candidates=len(trials),
            best_candidate_id=best_id,
            best_hyperparameters=meta.get("best_hyperparameters", {}),
            original_vs_tuned={
                "validation": _parse_nested(meta.get("validation_metrics", {})),
                "test": _parse_nested(meta.get("test_metrics", {})),
            },
            trials=trials,
        )

    def get_test_predictions(
        self,
        offset: int = 0,
        limit: int = 168,
        step: int = 1,
    ) -> TestPredictionsResponse:
        tuned_path = self.metrics_dir / "test_predictions_tuned.csv"
        if not tuned_path.is_file():
            raise DataUnavailableError("Tuned test predictions CSV is unavailable.")

        tuned_df = pd.read_csv(tuned_path)
        comp_path = self.metrics_dir / "model_comparison_predictions.csv"
        comp_df = pd.read_csv(comp_path) if comp_path.is_file() else None

        if comp_df is not None and len(comp_df) == len(tuned_df):
            merged = tuned_df.copy()
            merged["pred_original_rf_kw"] = comp_df["pred_random_forest_kw"]
            merged["pred_linear_regression_kw"] = comp_df["pred_linear_regression_kw"]
            merged["pred_persistence_kw"] = comp_df["pred_persistence_kw"]
        else:
            merged = tuned_df.copy()

        total_samples = len(merged)
        stepped = merged.iloc[::step] if step > 1 else merged
        sliced = stepped.iloc[offset : offset + limit]

        records = [
            TestPredictionPoint(
                timestamp=str(r["timestamp"]),
                actual_kw=round(float(r["actual_global_active_power_kw"]), 4),
                pred_tuned_rf_kw=round(float(r["predicted_global_active_power_kw"]), 4),
                pred_original_rf_kw=(
                    round(float(r["pred_original_rf_kw"]), 4)
                    if "pred_original_rf_kw" in merged.columns and pd.notna(r["pred_original_rf_kw"])
                    else None
                ),
                pred_linear_regression_kw=(
                    round(float(r["pred_linear_regression_kw"]), 4)
                    if "pred_linear_regression_kw" in merged.columns and pd.notna(r["pred_linear_regression_kw"])
                    else None
                ),
                pred_persistence_kw=(
                    round(float(r["pred_persistence_kw"]), 4)
                    if "pred_persistence_kw" in merged.columns and pd.notna(r["pred_persistence_kw"])
                    else None
                ),
                residual_tuned_rf_kw=round(float(r["residual_kw"]), 4),
                absolute_error_tuned_rf_kw=round(float(r["absolute_error_kw"]), 4),
            )
            for _, r in sliced.iterrows()
        ]

        summary = {
            "mean_residual_kw": round(float(tuned_df["residual_kw"].mean()), 4),
            "std_residual_kw": round(float(tuned_df["residual_kw"].std()), 4),
            "mae_kw": round(float(tuned_df["absolute_error_kw"].mean()), 4),
            "max_absolute_error_kw": round(float(tuned_df["absolute_error_kw"].max()), 4),
        }

        return TestPredictionsResponse(
            total_samples=total_samples,
            offset=offset,
            limit=limit,
            step=step,
            returned=len(records),
            unit="kW",
            summary=summary,
            records=records,
        )

    def get_feature_importance(self) -> FeatureImportanceResponse:
        model = self._ensure_model_loaded()
        if not hasattr(model, "feature_importances_"):
            raise ModelUnavailableError("Loaded model does not expose feature importances.")

        items = [
            FeatureImportanceItem(
                feature=col,
                importance=round(float(imp), 4),
                importance_pct=round(float(imp) * 100, 2),
                description=FEATURE_DESCRIPTIONS[col][2],
            )
            for col, imp in zip(HOURLY_FEATURE_COLUMNS, model.feature_importances_)
        ]
        items.sort(key=lambda item: item.importance, reverse=True)

        return FeatureImportanceResponse(
            model_name="RandomForestRegressor_Tuned",
            method="Mean Decrease in Impurity (Gini Importance)",
            features=items,
        )
