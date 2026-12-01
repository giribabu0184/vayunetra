"""Main FastAPI application entry point for VayuNetra."""

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api import air_quality, dashboard, health, pnecare, predictions, routes, sensors
from app.config import get_settings
from app.database import init_db
from app.utils.logging_config import get_logger, setup_logging

setup_logging()
logger = get_logger(__name__)
settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize SQLite tables cleanly on application startup."""
    init_db()
    logger.info("VayuNetra backend initialized (default target: %s)", settings.DEFAULT_LOCATION_NAME)
    yield


app = FastAPI(
    title="VayuNetra API",
    description=(
        "AI-Powered Location-Aware Air Quality Prediction, Preventive Respiratory "
        "Health Guidance (PneCare), Low-Exposure Route Guidance, and Sensor Validation."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

@app.middleware("http")
async def safe_error_middleware(request: Request, call_next):
    """Catch unexpected errors inside CORSMiddleware so CORS headers are preserved."""
    try:
        return await call_next(request)
    except Exception as exc:
        logger.exception("Unhandled exception: %s", exc)
        return JSONResponse(
            status_code=500,
            content={"detail": "An internal server error occurred while processing the request."},
        )


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_origin_regex=settings.CORS_ORIGIN_REGEX or None,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


app.include_router(health.router)
app.include_router(dashboard.router)
app.include_router(air_quality.router)
app.include_router(predictions.router)
app.include_router(pnecare.router)
app.include_router(routes.router)
app.include_router(sensors.router)


@app.get("/")
def root() -> dict:
    """API root metadata."""
    return {
        "name": settings.APP_NAME,
        "docs": "/docs",
        "health": "/api/health",
    }
