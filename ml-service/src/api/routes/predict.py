"""Next-hour electricity consumption prediction routes."""

import logging

from fastapi import APIRouter, Depends, HTTPException, status

from ..dependencies import get_energy_service
from ..schemas import (
    BatchPredictionRequest,
    BatchPredictionResponse,
    HistoryPredictionRequest,
    PredictionRequest,
    PredictionResponse,
)
from ..service import EnergyAPIService, ModelUnavailableError

logger = logging.getLogger(__name__)
router = APIRouter(tags=["Prediction"])


@router.post(
    "/predict",
    response_model=PredictionResponse,
    summary="Predict next-hour consumption from 8 engineered features",
    description=(
        "Predicts next-hour mean Global_active_power (kW) using the Tuned Random Forest "
        "Regressor and exact 8 leak-free features."
    ),
)
def predict(
    payload: PredictionRequest,
    service: EnergyAPIService = Depends(get_energy_service),
) -> PredictionResponse:
    try:
        return service.predict(payload)
    except ModelUnavailableError as exc:
        logger.warning("Prediction requested while model unavailable: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Prediction is unavailable because no deployable model is configured.",
        ) from exc


@router.post(
    "/predict/from-history",
    response_model=PredictionResponse,
    summary="Predict next-hour consumption from 24+ recent hourly readings",
    description=(
        "Accepts chronological hourly power readings (oldest to newest, min 24 values) and "
        "an observation timestamp, automatically computes lag and rolling features, and "
        "returns the next-hour forecast."
    ),
)
def predict_from_history(
    payload: HistoryPredictionRequest,
    service: EnergyAPIService = Depends(get_energy_service),
) -> PredictionResponse:
    try:
        return service.predict_from_history(payload)
    except ModelUnavailableError as exc:
        logger.warning("History prediction requested while model unavailable: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Prediction is unavailable because no deployable model is configured.",
        ) from exc


@router.post(
    "/predict/batch",
    response_model=BatchPredictionResponse,
    summary="Batch predict next-hour consumption for multiple feature rows",
    description="Runs Tuned Random Forest inference across up to 500 validated feature vectors.",
)
def predict_batch(
    payload: BatchPredictionRequest,
    service: EnergyAPIService = Depends(get_energy_service),
) -> BatchPredictionResponse:
    try:
        predictions = service.predict_batch(payload.items)
        return BatchPredictionResponse(
            predictions=predictions,
            count=len(predictions),
            unit="kW",
            horizon="next_1_hour",
        )
    except ModelUnavailableError as exc:
        logger.warning("Batch prediction requested while model unavailable: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Prediction is unavailable because no deployable model is configured.",
        ) from exc
