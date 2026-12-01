"""Validation and geospatial helper utilities."""

import math
from datetime import datetime, timezone
from typing import Optional


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate great-circle distance between two coordinates in kilometers."""
    r = 6371.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = (
        math.sin(dphi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2.0) ** 2
    )
    return 2.0 * r * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))


def ensure_utc(dt: datetime) -> datetime:
    """Normalize naive or timezone-aware datetime to UTC."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def validate_coordinates(lat: float, lon: float) -> tuple[float, float]:
    """Validate geographic latitude and longitude ranges."""
    if not (-90.0 <= lat <= 90.0):
        raise ValueError(f"Latitude {lat} must be between -90 and 90.")
    if not (-180.0 <= lon <= 180.0):
        raise ValueError(f"Longitude {lon} must be between -180 and 180.")
    return float(lat), float(lon)


def sanitize_concentration(value: Optional[float], max_val: float = 2000.0) -> Optional[float]:
    """Clamp/reject invalid pollutant concentration readings."""
    if value is None or math.isnan(value) or math.isinf(value):
        return None
    if value < 0.0 or value > max_val:
        return None
    return round(float(value), 3)
