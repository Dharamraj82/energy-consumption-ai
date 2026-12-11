"""Model metadata and readiness route."""

from fastapi import APIRouter, Depends

from ..dependencies import get_energy_service
from ..schemas import ModelInfoResponse
from ..service import EnergyAPIService

router = APIRouter(tags=["Model"])


@router.get(
    "/model-info",
    response_model=ModelInfoResponse,
    summary="Inspect active forecasting model contract and metrics",
    description=(
        "Returns model hyperparameters, exact 8 input feature specifications, evaluation "
        "metrics, and documented limitations without exposing local filesystem paths."
    ),
)
def model_info(service: EnergyAPIService = Depends(get_energy_service)) -> ModelInfoResponse:
    return service.get_model_info()
