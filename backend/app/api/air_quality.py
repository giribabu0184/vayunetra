"""Air quality current, historical, and station discovery endpoints."""

from typing import List, Literal

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_data_mode_param, get_target_location
from app.schemas import (
    AirQualityHistoryResponse,
    CurrentAirQualityResponse,
    StationInfo,
)
from app.services.aq_data_service import fetch_openaq_stations
from app.services.data_fusion import get_fused_current_air_quality, get_fused_history

router = APIRouter(prefix="/api/air-quality", tags=["Air Quality"])


@router.get("/current", response_model=CurrentAirQualityResponse)
async def get_current_air_quality(
    loc: tuple[float, float, str] = Depends(get_target_location),
    mode: Literal["auto", "real", "synthetic"] = Depends(get_data_mode_param),
    db: Session = Depends(get_db),
) -> CurrentAirQualityResponse:
    """Retrieve current air quality, weather, nearest stations, and CPCB AQI."""
    lat, lon, name = loc
    return await get_fused_current_air_quality(db, lat, lon, name, requested_mode=mode)


@router.get("/history", response_model=AirQualityHistoryResponse)
async def get_air_quality_history(
    loc: tuple[float, float, str] = Depends(get_target_location),
    mode: Literal["auto", "real", "synthetic"] = Depends(get_data_mode_param),
    hours: int = 72,
    db: Session = Depends(get_db),
) -> AirQualityHistoryResponse:
    """Retrieve synchronized historical particulate and weather series."""
    lat, lon, _ = loc
    clamped_hours = max(6, min(336, hours))
    data_mode, points = await get_fused_history(db, lat, lon, hours=clamped_hours, requested_mode=mode)
    return AirQualityHistoryResponse(
        latitude=lat,
        longitude=lon,
        data_mode=data_mode,
        count=len(points),
        points=points,
    )


@router.get("/stations")
async def get_nearby_stations(
    loc: tuple[float, float, str] = Depends(get_target_location),
) -> dict:
    """Discover real monitoring stations around target coordinates via OpenAQ v3."""
    lat, lon, name = loc
    stations: List[StationInfo]
    stations, radius_km, err = await fetch_openaq_stations(lat, lon)
    return {
        "location_name": name,
        "latitude": lat,
        "longitude": lon,
        "search_radius_km": radius_km,
        "count": len(stations),
        "stations": [s.model_dump() for s in stations],
        "status": "ok" if stations else "unavailable",
        "message": err or f"Found {len(stations)} station(s) within {radius_km:.0f} km.",
    }
