"""Historical UCI telemetry data exploration routes."""

from datetime import datetime
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status

from ..dependencies import get_energy_service
from ..schemas import DataSummaryResponse, HourlyDataResponse, SampleWindowResponse
from ..service import DataUnavailableError, EnergyAPIService

router = APIRouter(prefix="/data", tags=["Data Explorer"])


@router.get(
    "/summary",
    response_model=DataSummaryResponse,
    summary="Get dataset overview, summary statistics, and diurnal/weekly profiles",
    description=(
        "Returns aggregate statistics across the 34,589 hourly UCI observations, "
        "70/15/15 chronological split boundaries, and average 24-hour and 7-day profiles."
    ),
)
def data_summary(service: EnergyAPIService = Depends(get_energy_service)) -> DataSummaryResponse:
    try:
        return service.get_data_summary()
    except DataUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc


@router.get(
    "/hourly",
    response_model=HourlyDataResponse,
    summary="Query paginated historical hourly electricity consumption",
    description="Filter by optional ISO start/end timestamps and paginate or downsample hourly kW readings.",
)
def hourly_data(
    start: Optional[datetime] = Query(default=None, description="Inclusive start timestamp (ISO 8601)"),
    end: Optional[datetime] = Query(default=None, description="Inclusive end timestamp (ISO 8601)"),
    offset: int = Query(default=0, ge=0, description="Pagination offset"),
    limit: int = Query(default=168, ge=1, le=2000, description="Maximum records to return (default 168 = 1 week)"),
    step: int = Query(default=1, ge=1, le=168, description="Downsampling stride in hours (e.g. 24 = daily)"),
    service: EnergyAPIService = Depends(get_energy_service),
) -> HourlyDataResponse:
    if start is not None and end is not None and start > end:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="'start' timestamp must be less than or equal to 'end' timestamp.",
        )
    try:
        return service.get_hourly_data(start=start, end=end, offset=offset, limit=limit, step=step)
    except DataUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc


@router.get(
    "/sample-window",
    response_model=SampleWindowResponse,
    summary="Fetch a real 24-hour historical window with computed features and actual target",
    description=(
        "Returns a genuine 24-hour history window from train, validation, or held-out test "
        "data together with the 8 derived input features and observed next-hour consumption."
    ),
)
def sample_window(
    split: Literal["train", "validation", "test"] = Query(default="test"),
    index: int = Query(default=0, ge=0, description="Sample index within the chosen split"),
    service: EnergyAPIService = Depends(get_energy_service),
) -> SampleWindowResponse:
    try:
        return service.get_sample_window(split=split, index=index)
    except IndexError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc
    except DataUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
