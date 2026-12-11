"""Health check route."""

from fastapi import APIRouter, Depends

from .. import config
from ..dependencies import get_energy_service
from ..schemas import HealthResponse
from ..service import EnergyAPIService

router = APIRouter(tags=["Health"])


@router.get(
    "/health",
    response_model=HealthResponse,
    summary="Check service liveness and artifact readiness",
    description="Returns service liveness plus whether the trained model and hourly dataset are ready.",
)
def health(service: EnergyAPIService = Depends(get_energy_service)) -> HealthResponse:
    return HealthResponse(
        status="ok",
        service="energy-consumption-ml-api",
        version=config.API_VERSION,
        model_loaded=service.is_model_loaded,
        dataset_available=service.is_dataset_available,
    )
