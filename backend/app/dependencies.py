"""Shared FastAPI dependencies for coordinates and query validation."""

from typing import Literal

from fastapi import HTTPException, Query

from app.config import get_settings
from app.utils.validators import validate_coordinates

settings = get_settings()


def get_target_location(
    lat: float = Query(default=settings.DEFAULT_LATITUDE, description="Target latitude"),
    lon: float = Query(default=settings.DEFAULT_LONGITUDE, description="Target longitude"),
    location_name: str = Query(
        default=settings.DEFAULT_LOCATION_NAME,
        max_length=160,
        description="Display name for target location",
    ),
) -> tuple[float, float, str]:
    """Validate target coordinate query parameters."""
    try:
        vlat, vlon = validate_coordinates(lat, lon)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return vlat, vlon, location_name


def get_data_mode_param(
    mode: Literal["auto", "real", "synthetic"] = Query(
        default="auto",
        description="Data source mode preference: auto, real, or synthetic",
    )
) -> Literal["auto", "real", "synthetic"]:
    """Validate requested data source mode."""
    return mode
