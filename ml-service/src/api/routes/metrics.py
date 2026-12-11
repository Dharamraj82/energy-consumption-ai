"""Model benchmarks, hyperparameter tuning, and test evaluation routes."""

from fastapi import APIRouter, Depends, HTTPException, Query, status

from ..dependencies import get_energy_service
from ..schemas import (
    FeatureImportanceResponse,
    ModelComparisonResponse,
    TestPredictionsResponse,
    TuningResultsResponse,
)
from ..service import DataUnavailableError, EnergyAPIService, ModelUnavailableError

router = APIRouter(prefix="/metrics", tags=["Metrics & Evaluation"])


@router.get(
    "/models",
    response_model=ModelComparisonResponse,
    summary="Compare Persistence, Linear Regression, Original RF, and Tuned RF",
    description="Returns validation and held-out test MAE, RMSE, R², MAPE, error reduction, and artifact sizes.",
)
def model_comparison(service: EnergyAPIService = Depends(get_energy_service)) -> ModelComparisonResponse:
    try:
        return service.get_model_comparison()
    except DataUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc


@router.get(
    "/tuning",
    response_model=TuningResultsResponse,
    summary="Inspect all 20 Random Forest hyperparameter tuning trials",
    description="Returns validation metrics and training time for each of the 20 candidate configurations.",
)
def tuning_results(service: EnergyAPIService = Depends(get_energy_service)) -> TuningResultsResponse:
    try:
        return service.get_tuning_results()
    except DataUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc


@router.get(
    "/predictions",
    response_model=TestPredictionsResponse,
    summary="Inspect held-out test-set actual vs. predicted consumption series",
    description="Paginates the 5,185 chronological test hours with Tuned RF, Original RF, Linear Regression, and Persistence forecasts.",
)
def test_predictions(
    offset: int = Query(default=0, ge=0, description="Pagination offset within test set"),
    limit: int = Query(default=168, ge=1, le=1000, description="Records to return (default 168 = 1 week)"),
    step: int = Query(default=1, ge=1, le=168, description="Sampling stride in hours"),
    service: EnergyAPIService = Depends(get_energy_service),
) -> TestPredictionsResponse:
    try:
        return service.get_test_predictions(offset=offset, limit=limit, step=step)
    except DataUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc


@router.get(
    "/feature-importance",
    response_model=FeatureImportanceResponse,
    summary="Inspect feature importances of the active Tuned Random Forest",
    description="Returns sorted Mean Decrease in Impurity (Gini importance) weights across all 8 features.",
)
def feature_importance(service: EnergyAPIService = Depends(get_energy_service)) -> FeatureImportanceResponse:
    try:
        return service.get_feature_importance()
    except ModelUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Feature importance is unavailable because no deployable model is configured.",
        ) from exc
