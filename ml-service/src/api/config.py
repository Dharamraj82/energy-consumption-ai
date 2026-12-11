"""Configuration and path settings for the Energy Consumption Prediction API."""

import os
from pathlib import Path
from typing import List

ML_SERVICE_ROOT = Path(__file__).resolve().parents[2]

MODEL_PATH = Path(
    os.getenv("ENERGY_MODEL_PATH", ML_SERVICE_ROOT / "models" / "random_forest_tuned.joblib")
)
METADATA_PATH = Path(
    os.getenv(
        "ENERGY_METADATA_PATH",
        ML_SERVICE_ROOT / "models" / "random_forest_tuned_metadata.json",
    )
)
HOURLY_DATA_PATH = Path(
    os.getenv(
        "ENERGY_HOURLY_DATA_PATH",
        ML_SERVICE_ROOT / "data" / "processed" / "hourly_consumption.csv",
    )
)
METRICS_DIR = Path(
    os.getenv("ENERGY_METRICS_DIR", ML_SERVICE_ROOT / "reports" / "metrics")
)
MODEL_COMPARISON_CSV = METRICS_DIR / "model_comparison.csv"
TUNING_RESULTS_CSV = METRICS_DIR / "random_forest_tuning.csv"
TUNED_PREDICTIONS_CSV = METRICS_DIR / "test_predictions_tuned.csv"
MODEL_COMPARISON_PREDICTIONS_CSV = METRICS_DIR / "model_comparison_predictions.csv"

API_TITLE = "Energy Consumption Prediction API"
API_VERSION = "1.0.0"
API_DESCRIPTION = (
    "REST API serving the Tuned Random Forest Regressor for next-hour residential "
    "electricity consumption forecasting (kW), plus historical UCI telemetry and "
    "model benchmark/tuning evaluation endpoints."
)

DEFAULT_CORS_ORIGINS: List[str] = [
    origin.strip()
    for origin in os.getenv(
        "ENERGY_CORS_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000",
    ).split(",")
    if origin.strip()
]

# Documented dataset constants from the research pipeline
RAW_MINUTE_RECORDS = 2_075_259
INTERPOLATED_MISSING_HOURS = 421
TRAIN_FRACTION = 0.70
VALIDATION_FRACTION = 0.15
