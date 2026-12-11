"""FastAPI application entry point for Energy Consumption Prediction & Data Explorer API."""

from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import config
from .dependencies import get_default_service
from .routes import data, health, metrics, model_info, predict
from .service import EnergyAPIService


def create_app(energy_service: Optional[EnergyAPIService] = None) -> FastAPI:
    """Create and configure the FastAPI application instance."""

    @asynccontextmanager
    async def lifespan(application: FastAPI):
        service = getattr(application.state, "energy_service", None)
        if service is None:
            service = get_default_service()
            application.state.energy_service = service
        service.preload()
        yield

    application = FastAPI(
        title=config.API_TITLE,
        version=config.API_VERSION,
        description=config.API_DESCRIPTION,
        lifespan=lifespan,
    )

    if energy_service is not None:
        application.state.energy_service = energy_service

    application.add_middleware(
        CORSMiddleware,
        allow_origins=config.DEFAULT_CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["*"],
    )

    application.include_router(health.router)
    application.include_router(model_info.router)
    application.include_router(predict.router)
    application.include_router(data.router)
    application.include_router(metrics.router)

    return application


app = create_app()
