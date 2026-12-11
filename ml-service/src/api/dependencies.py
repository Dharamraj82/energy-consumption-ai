"""FastAPI dependencies providing access to the singleton EnergyAPIService."""

from fastapi import Request

from .service import EnergyAPIService

_DEFAULT_SERVICE: EnergyAPIService | None = None


def get_default_service() -> EnergyAPIService:
    """Return a lazily initialized singleton EnergyAPIService."""
    global _DEFAULT_SERVICE
    if _DEFAULT_SERVICE is None:
        _DEFAULT_SERVICE = EnergyAPIService()
    return _DEFAULT_SERVICE


def get_energy_service(request: Request) -> EnergyAPIService:
    """Resolve EnergyAPIService from app.state if present, else fallback singleton."""
    service = getattr(request.app.state, "energy_service", None)
    if service is None:
        service = get_default_service()
        request.app.state.energy_service = service
    return service
