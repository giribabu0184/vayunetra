"""Weather data collection from Open-Meteo and NASA POWER APIs."""

import json
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple

import httpx
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import WeatherObservation
from app.schemas import WeatherSnapshot
from app.utils.logging_config import get_logger
from app.utils.validators import ensure_utc

logger = get_logger(__name__)
settings = get_settings()

# Simple in-memory TTL cache keyed by rounded coordinates
_WEATHER_CACHE: Dict[str, Tuple[datetime, WeatherSnapshot, List[Dict[str, Any]]]] = {}


async def fetch_open_meteo(lat: float, lon: float, past_hours: int = 48) -> Tuple[Optional[WeatherSnapshot], List[Dict[str, Any]], Optional[str]]:
    """Fetch current and recent hourly meteorological observations from Open-Meteo."""
    url = f"{settings.OPEN_METEO_BASE_URL}/forecast"
    params = {
        "latitude": round(lat, 4),
        "longitude": round(lon, 4),
        "hourly": "temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,surface_pressure,precipitation,shortwave_radiation,cloud_cover",
        "past_days": max(1, min(7, past_hours // 24)),
        "forecast_days": 1,
        "timezone": "UTC",
        "wind_speed_unit": "ms",
    }
    try:
        async with httpx.AsyncClient(timeout=settings.EXTERNAL_API_TIMEOUT_SECONDS) as client:
            resp = await client.get(url, params=params)
            resp.raise_for_status()
            payload = resp.json()
    except Exception as exc:
        logger.warning("Open-Meteo request failed: %s", exc)
        return None, [], f"Open-Meteo unavailable: {type(exc).__name__}"

    hourly = payload.get("hourly") or {}
    times = hourly.get("time") or []
    if not times:
        return None, [], "Open-Meteo returned empty hourly series."

    now = datetime.now(timezone.utc)
    rows: List[Dict[str, Any]] = []
    latest_snapshot: Optional[WeatherSnapshot] = None
    best_diff = float("inf")

    temps = hourly.get("temperature_2m", [])
    hums = hourly.get("relative_humidity_2m", [])
    winds = hourly.get("wind_speed_10m", [])
    wdirs = hourly.get("wind_direction_10m", [])
    press = hourly.get("surface_pressure", [])
    precs = hourly.get("precipitation", [])
    rads = hourly.get("shortwave_radiation", [])
    clouds = hourly.get("cloud_cover", [])

    for idx, ts_str in enumerate(times):
        ts = ensure_utc(datetime.fromisoformat(ts_str))
        row = {
            "timestamp": ts,
            "temperature_c": temps[idx] if idx < len(temps) else None,
            "humidity_pct": hums[idx] if idx < len(hums) else None,
            "wind_speed_ms": winds[idx] if idx < len(winds) else None,
            "wind_direction_deg": wdirs[idx] if idx < len(wdirs) else None,
            "pressure_hpa": press[idx] if idx < len(press) else None,
            "precipitation_mm": precs[idx] if idx < len(precs) else None,
            "solar_radiation_wm2": rads[idx] if idx < len(rads) else None,
            "cloud_cover_pct": clouds[idx] if idx < len(clouds) else None,
            "source": "open-meteo",
        }
        rows.append(row)

        diff = abs((now - ts).total_seconds())
        if ts <= now + timedelta(minutes=45) and diff < best_diff:
            best_diff = diff
            latest_snapshot = WeatherSnapshot(
                timestamp=ts,
                temperature_c=row["temperature_c"],
                humidity_pct=row["humidity_pct"],
                wind_speed_ms=row["wind_speed_ms"],
                wind_direction_deg=row["wind_direction_deg"],
                pressure_hpa=row["pressure_hpa"],
                precipitation_mm=row["precipitation_mm"],
                solar_radiation_wm2=row["solar_radiation_wm2"],
                cloud_cover_pct=row["cloud_cover_pct"],
                source="open-meteo",
                resolution_note="Gridded meteorological model output (~9-11 km spatial resolution), not a street-level sensor.",
                quality_status="valid",
                retrieved_at=now,
            )

    return latest_snapshot, rows, None


async def fetch_nasa_power_hourly(lat: float, lon: float, days_back: int = 5) -> Tuple[List[Dict[str, Any]], Optional[str]]:
    """Fetch coarse-resolution historical meteorological data from NASA POWER API."""
    end_dt = datetime.now(timezone.utc) - timedelta(days=2)  # NASA POWER lags ~2 days
    start_dt = end_dt - timedelta(days=days_back)
    params = {
        "parameters": "T2M,RH2M,WS10M,WD10M,PS,PRECTOTCORR,ALLSKY_SFC_SW_DWN",
        "community": "RE",
        "longitude": round(lon, 4),
        "latitude": round(lat, 4),
        "start": start_dt.strftime("%Y%m%d"),
        "end": end_dt.strftime("%Y%m%d"),
        "format": "JSON",
    }
    try:
        async with httpx.AsyncClient(timeout=settings.EXTERNAL_API_TIMEOUT_SECONDS) as client:
            resp = await client.get(settings.NASA_POWER_BASE_URL, params=params)
            resp.raise_for_status()
            payload = resp.json()
    except Exception as exc:
        logger.warning("NASA POWER request failed: %s", exc)
        return [], f"NASA POWER unavailable: {type(exc).__name__}"

    param_block = payload.get("properties", {}).get("parameter", {})
    t2m = param_block.get("T2M", {})
    if not t2m:
        return [], "NASA POWER returned empty parameter block."

    rows: List[Dict[str, Any]] = []
    for key, temp_val in t2m.items():
        try:
            ts = ensure_utc(datetime.strptime(key, "%Y%m%d%H"))
        except ValueError:
            continue

        def clean(val: Any) -> Optional[float]:
            if val is None or float(val) <= -900:
                return None
            return float(val)

        ps_kpa = clean(param_block.get("PS", {}).get(key))
        rows.append(
            {
                "timestamp": ts,
                "temperature_c": clean(temp_val),
                "humidity_pct": clean(param_block.get("RH2M", {}).get(key)),
                "wind_speed_ms": clean(param_block.get("WS10M", {}).get(key)),
                "wind_direction_deg": clean(param_block.get("WD10M", {}).get(key)),
                "pressure_hpa": round(ps_kpa * 10.0, 2) if ps_kpa is not None else None,
                "precipitation_mm": clean(param_block.get("PRECTOTCORR", {}).get(key)),
                "solar_radiation_wm2": clean(param_block.get("ALLSKY_SFC_SW_DWN", {}).get(key)),
                "cloud_cover_pct": None,
                "source": "nasa-power",
            }
        )
    return rows, None


def persist_weather_rows(db: Session, lat: float, lon: float, rows: List[Dict[str, Any]]) -> None:
    """Persist non-duplicate weather observations to SQLite."""
    rlat, rlon = round(lat, 3), round(lon, 3)
    units = json.dumps(
        {
            "temperature_c": "°C",
            "humidity_pct": "%",
            "wind_speed_ms": "m/s",
            "pressure_hpa": "hPa",
            "precipitation_mm": "mm",
            "solar_radiation_wm2": "W/m²",
        }
    )
    for row in rows[-72:]:
        ts = ensure_utc(row["timestamp"])
        exists = (
            db.query(WeatherObservation.id)
            .filter(
                WeatherObservation.latitude == rlat,
                WeatherObservation.longitude == rlon,
                WeatherObservation.timestamp == ts,
                WeatherObservation.source == row["source"],
            )
            .first()
        )
        if exists:
            continue
        db.add(
            WeatherObservation(
                latitude=rlat,
                longitude=rlon,
                timestamp=ts,
                temperature_c=row.get("temperature_c"),
                humidity_pct=row.get("humidity_pct"),
                wind_speed_ms=row.get("wind_speed_ms"),
                wind_direction_deg=row.get("wind_direction_deg"),
                pressure_hpa=row.get("pressure_hpa"),
                precipitation_mm=row.get("precipitation_mm"),
                solar_radiation_wm2=row.get("solar_radiation_wm2"),
                cloud_cover_pct=row.get("cloud_cover_pct"),
                source=row["source"],
                units_json=units,
                quality_status="valid",
            )
        )
    db.commit()


async def get_weather_with_fallback(
    db: Session, lat: float, lon: float, use_cache: bool = True
) -> Tuple[Optional[WeatherSnapshot], List[Dict[str, Any]], List[str]]:
    """Retrieve live weather from Open-Meteo (with NASA POWER enrichment or DB cache fallback)."""
    cache_key = f"{round(lat, 2)}:{round(lon, 2)}"
    now = datetime.now(timezone.utc)
    if use_cache and cache_key in _WEATHER_CACHE:
        cached_at, snap, rows = _WEATHER_CACHE[cache_key]
        if (now - cached_at).total_seconds() < settings.CACHE_TTL_SECONDS:
            return snap, rows, []

    errors: List[str] = []
    snap, rows, om_err = await fetch_open_meteo(lat, lon)
    if om_err:
        errors.append(om_err)

    if rows:
        try:
            persist_weather_rows(db, lat, lon, rows)
        except Exception as exc:
            db.rollback()
            logger.warning("Failed persisting weather rows: %s", exc)

    if snap is not None:
        _WEATHER_CACHE[cache_key] = (now, snap, rows)
        return snap, rows, errors

    # Fallback to cached database observations (clearly labelled as cached)
    cached_db = (
        db.query(WeatherObservation)
        .order_by(WeatherObservation.timestamp.desc())
        .limit(48)
        .all()
    )
    if cached_db:
        latest = cached_db[0]
        cached_snap = WeatherSnapshot(
            timestamp=ensure_utc(latest.timestamp),
            temperature_c=latest.temperature_c,
            humidity_pct=latest.humidity_pct,
            wind_speed_ms=latest.wind_speed_ms,
            wind_direction_deg=latest.wind_direction_deg,
            pressure_hpa=latest.pressure_hpa,
            precipitation_mm=latest.precipitation_mm,
            solar_radiation_wm2=latest.solar_radiation_wm2,
            cloud_cover_pct=latest.cloud_cover_pct,
            source=f"{latest.source} (cached)",
            resolution_note="Cached gridded meteorological data; live weather API unreachable.",
            quality_status="cached",
            retrieved_at=ensure_utc(latest.retrieved_at),
        )
        db_rows = [
            {
                "timestamp": ensure_utc(r.timestamp),
                "temperature_c": r.temperature_c,
                "humidity_pct": r.humidity_pct,
                "wind_speed_ms": r.wind_speed_ms,
                "wind_direction_deg": r.wind_direction_deg,
                "pressure_hpa": r.pressure_hpa,
                "precipitation_mm": r.precipitation_mm,
                "solar_radiation_wm2": r.solar_radiation_wm2,
                "cloud_cover_pct": r.cloud_cover_pct,
                "source": r.source,
            }
            for r in reversed(cached_db)
        ]
        return cached_snap, db_rows, errors

    return None, [], errors
