"""Data fusion layer synchronizing AQ station observations and meteorological data."""

from datetime import datetime, timezone
from typing import List, Literal, Optional, Tuple

from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import AirQualityObservation, SensorObservation
from app.schemas import (
    AirQualityHistoryPoint,
    CurrentAirQualityResponse,
    DataMode,
    StationInfo,
)
from app.services.aq_data_service import (
    fetch_openaq_latest_batch,
    fetch_openaq_stations,
    persist_real_aq_observation,
    seed_synthetic_observations_if_empty,
    upsert_stations,
)
from app.services.aqi_service import calculate_indian_aqi
from app.services.weather_service import get_weather_with_fallback
from app.utils.logging_config import get_logger
from app.utils.validators import ensure_utc, haversine_km

logger = get_logger(__name__)
settings = get_settings()


async def get_fused_current_air_quality(
    db: Session,
    lat: float,
    lon: float,
    location_name: str,
    requested_mode: Literal["auto", "real", "synthetic"] = "auto",
) -> CurrentAirQualityResponse:
    """Gather current weather and air quality observations with explicit provenance."""
    now = datetime.now(timezone.utc)
    api_errors: List[str] = []

    # 1. Weather (Open-Meteo live -> DB cache fallback)
    weather_snap, _, weather_errors = await get_weather_with_fallback(db, lat, lon)
    api_errors.extend(weather_errors)

    # 2. Air Quality Stations (OpenAQ v3) unless user explicitly selected synthetic demo mode
    stations: List[StationInfo] = []
    search_radius = 25.0
    pm25 = pm10 = no2 = so2 = co = o3 = None
    real_obs_timestamp: Optional[datetime] = None

    if requested_mode != "synthetic":
        stations, search_radius, aq_err = await fetch_openaq_stations(lat, lon)
        if aq_err:
            api_errors.append(aq_err)
        if stations:
            try:
                upsert_stations(db, stations)
            except Exception as exc:
                db.rollback()
                logger.warning("Station upsert failed: %s", exc)

            latest_batch = await fetch_openaq_latest_batch(stations)
            for st, latest in zip(stations[:3], latest_batch):
                if not latest:
                    continue
                st.pm25 = latest.get("pm25")
                st.pm10 = latest.get("pm10")
                st.last_observed_at = latest.get("timestamp", st.last_observed_at)
                try:
                    persist_real_aq_observation(db, st, latest)
                except Exception as exc:
                    db.rollback()
                    logger.warning("Failed persisting OpenAQ observation: %s", exc)

                if pm25 is None and (latest.get("pm25") is not None or latest.get("pm10") is not None):
                    pm25 = latest.get("pm25")
                    pm10 = latest.get("pm10")
                    no2 = latest.get("no2")
                    so2 = latest.get("so2")
                    co = latest.get("co")
                    o3 = latest.get("o3")
                    real_obs_timestamp = st.last_observed_at

    # Check if local user sensor has reported recently
    sensor_obs = (
        db.query(SensorObservation)
        .order_by(SensorObservation.timestamp.desc())
        .first()
    )

    data_mode: DataMode
    is_direct_local = False
    gap_notice: str

    if requested_mode != "synthetic" and (pm25 is not None or pm10 is not None) and stations:
        nearest = next((s for s in stations if s.pm25 is not None or s.pm10 is not None), stations[0])
        is_direct_local = nearest.distance_km <= 5.0
        data_mode = "REAL" if weather_snap and "cached" not in weather_snap.source else "MIXED"
        if is_direct_local:
            gap_notice = f"Direct monitoring station '{nearest.name}' at {nearest.distance_km:.1f} km."
        else:
            gap_notice = (
                f"No direct ground station within 5 km of {location_name}. "
                f"Showing regional OpenAQ station '{nearest.name}' ({nearest.distance_km:.1f} km away); "
                "distant observations are regional context, not local street-level ground truth."
            )
    elif requested_mode != "synthetic" and sensor_obs is not None:
        dist_km = round(haversine_km(lat, lon, sensor_obs.latitude, sensor_obs.longitude), 2)
        pm25 = sensor_obs.pm25
        pm10 = sensor_obs.pm10
        real_obs_timestamp = ensure_utc(sensor_obs.timestamp)
        is_direct_local = dist_km <= 5.0
        data_mode = "MIXED"
        gap_notice = (
            f"Using ingested low-cost sensor '{sensor_obs.device_id}' ({dist_km:.1f} km away) "
            "combined with meteorological data. Low-cost sensors require reference calibration."
        )
    else:
        if requested_mode == "real":
            data_mode = "REAL"
            gap_notice = (
                f"Direct monitoring is unavailable for {location_name}. "
                "Real-only mode requested; no synthetic values substituted."
            )
        else:
            seed_synthetic_observations_if_empty(db)
            synth_latest = (
                db.query(AirQualityObservation)
                .filter(AirQualityObservation.data_mode == "SYNTHETIC")
                .order_by(AirQualityObservation.timestamp.desc())
                .first()
            )
            if synth_latest:
                pm25 = synth_latest.pm25
                pm10 = synth_latest.pm10
                no2 = synth_latest.no2
                so2 = synth_latest.so2
                co = synth_latest.co
                o3 = synth_latest.o3
                real_obs_timestamp = ensure_utc(synth_latest.timestamp)
                data_mode = "MIXED" if (weather_snap and "cached" not in weather_snap.source) else "SYNTHETIC"
                if requested_mode == "synthetic":
                    data_mode = "SYNTHETIC"
                gap_notice = (
                    f"{location_name} lacks a direct public AQ monitoring station in the active feed. "
                    "Pollutant concentrations shown are SYNTHETIC demonstration data (clearly non-physical); "
                    + (
                        "meteorological variables are live from Open-Meteo."
                        if data_mode == "MIXED"
                        else "both pollutant and fallback fields are synthetic demonstration values."
                    )
                )
            else:
                data_mode = "SYNTHETIC"
                gap_notice = f"No live air-quality station or synthetic dataset loaded for {location_name}."

    aqi = calculate_indian_aqi(pm25=pm25, pm10=pm10, no2=no2, so2=so2, co=co, o3=o3)

    return CurrentAirQualityResponse(
        location_name=location_name,
        latitude=lat,
        longitude=lon,
        data_mode=data_mode,
        is_direct_local_station=is_direct_local,
        monitoring_gap_notice=gap_notice,
        last_updated_utc=real_obs_timestamp or (weather_snap.timestamp if weather_snap else now),
        pm25=pm25,
        pm10=pm10,
        no2=no2,
        so2=so2,
        co=co,
        o3=o3,
        aqi=aqi,
        weather=weather_snap,
        nearest_stations=stations,
        search_radius_km=search_radius,
        api_errors=api_errors,
    )


async def get_fused_history(
    db: Session,
    lat: float,
    lon: float,
    hours: int = 72,
    requested_mode: Literal["auto", "real", "synthetic"] = "auto",
) -> Tuple[DataMode, List[AirQualityHistoryPoint]]:
    """Return synchronized hourly historical air quality & weather series."""
    if requested_mode != "synthetic":
        real_rows = (
            db.query(AirQualityObservation)
            .filter(AirQualityObservation.data_mode == "REAL")
            .order_by(AirQualityObservation.timestamp.desc())
            .limit(hours)
            .all()
        )
        if len(real_rows) >= 6:
            _, weather_rows, _ = await get_weather_with_fallback(db, lat, lon)
            weather_by_hr = {
                ensure_utc(w["timestamp"]).replace(minute=0, second=0, microsecond=0): w
                for w in weather_rows
            }
            points = []
            for r in reversed(real_rows):
                ts = ensure_utc(r.timestamp)
                w = weather_by_hr.get(ts.replace(minute=0, second=0, microsecond=0), {})
                points.append(
                    AirQualityHistoryPoint(
                        timestamp=ts,
                        pm25=r.pm25,
                        pm10=r.pm10,
                        temperature_c=w.get("temperature_c"),
                        humidity_pct=w.get("humidity_pct"),
                        wind_speed_ms=w.get("wind_speed_ms"),
                        data_mode="REAL",
                        source=r.source,
                    )
                )
            return "REAL", points

    if requested_mode == "real":
        real_rows = (
            db.query(AirQualityObservation)
            .filter(AirQualityObservation.data_mode == "REAL")
            .order_by(AirQualityObservation.timestamp.desc())
            .limit(hours)
            .all()
        )
        return "REAL", [
            AirQualityHistoryPoint(
                timestamp=ensure_utc(r.timestamp),
                pm25=r.pm25,
                pm10=r.pm10,
                data_mode="REAL",
                source=r.source,
            )
            for r in reversed(real_rows)
        ]

    seed_synthetic_observations_if_empty(db)
    synth_rows = (
        db.query(AirQualityObservation)
        .filter(AirQualityObservation.data_mode == "SYNTHETIC")
        .order_by(AirQualityObservation.timestamp.desc())
        .limit(hours)
        .all()
    )
    _, weather_rows, _ = await get_weather_with_fallback(db, lat, lon)
    weather_by_hr = {
        ensure_utc(w["timestamp"]).replace(minute=0, second=0, microsecond=0): w
        for w in weather_rows
    }
    mode: DataMode = "MIXED" if (requested_mode == "auto" and weather_rows) else "SYNTHETIC"
    points = []
    for r in reversed(synth_rows):
        ts = ensure_utc(r.timestamp)
        w = weather_by_hr.get(ts.replace(minute=0, second=0, microsecond=0), {})
        points.append(
            AirQualityHistoryPoint(
                timestamp=ts,
                pm25=r.pm25,
                pm10=r.pm10,
                temperature_c=w.get("temperature_c"),
                humidity_pct=w.get("humidity_pct"),
                wind_speed_ms=w.get("wind_speed_ms"),
                data_mode=mode,
                source=r.source,
            )
        )
    return mode, points
