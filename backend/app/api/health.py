"""Health check and external configuration status router."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.ml.inference import models_are_ready
from app.schemas import HealthResponse
from app.services.route_service import check_osrm_status

router = APIRouter(prefix="/api", tags=["Health"])
settings = get_settings()


@router.get("/health", response_model=HealthResponse)
async def health_check(db: Session = Depends(get_db)) -> HealthResponse:
    """Return service health, database status, ML readiness, and external API config."""
    db_ok = False
    try:
        db.execute(text("SELECT 1"))
        db_ok = True
    except Exception:
        db_ok = False

    osrm_status = await check_osrm_status()
    m_ready = models_are_ready()
    active_mode = "REAL" if settings.OPENAQ_API_KEY else "MIXED/SYNTHETIC_DEMO"

    return HealthResponse(
        status="ok" if db_ok else "degraded",
        app_name=settings.APP_NAME,
        timestamp_utc=datetime.now(timezone.utc),
        database_connected=db_ok,
        models_ready=m_ready,
        active_data_mode=active_mode,
        external_services={
            "open_meteo": {"configured": True, "endpoint": settings.OPEN_METEO_BASE_URL},
            "nasa_power": {"configured": True, "endpoint": settings.NASA_POWER_BASE_URL},
            "openaq": {
                "configured": bool(settings.OPENAQ_API_KEY),
                "note": "API key set" if settings.OPENAQ_API_KEY else "OPENAQ_API_KEY not set in .env",
            },
            "osrm": osrm_status,
        },
    )
