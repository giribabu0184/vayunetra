"""Air quality station discovery and observation retrieval via OpenAQ v3."""

import asyncio
import json
import math
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple

import httpx
import pandas as pd
from sqlalchemy.orm import Session

from app.config import DATA_DIR, get_settings
from app.models import AirQualityObservation, Station
from app.schemas import StationInfo
from app.utils.logging_config import get_logger
from app.utils.validators import ensure_utc, haversine_km, sanitize_concentration

logger = get_logger(__name__)
settings = get_settings()

SEARCH_RADII_KM = [25.0, 50.0, 100.0, 200.0]

# Molecular weights (g/mol) for ppb/ppm -> ug/m3 conversion at 25C, 1 atm (molar vol 24.45 L)
MOLECULAR_WEIGHTS = {
    "co": 28.01,
    "no2": 46.01,
    "so2": 64.07,
    "o3": 48.00,
    "nh3": 17.03,
}

# In-memory cache: station_id -> {sensor_id: (param_name, units)}
_STATION_SENSOR_MAP: Dict[str, Dict[int, Tuple[str, str]]] = {}
# Cache for station searches: cache_key -> (fetched_at, stations, radius_km, error)
_STATIONS_CACHE: Dict[str, Tuple[datetime, List[StationInfo], float, Optional[str]]] = {}
# Cache for latest measurements: station_id -> (fetched_at, parsed_dict)
_LATEST_CACHE: Dict[str, Tuple[datetime, Dict[str, Any]]] = {}


def _bbox_from_radius(lat: float, lon: float, radius_km: float) -> str:
    """Compute min_lon,min_lat,max_lon,max_lat bounding box string for OpenAQ v3."""
    lat_delta = radius_km / 111.0
    cos_lat = max(0.1, math.cos(math.radians(lat)))
    lon_delta = radius_km / (111.0 * cos_lat)
    min_lon = max(-180.0, lon - lon_delta)
    max_lon = min(180.0, lon + lon_delta)
    min_lat = max(-90.0, lat - lat_delta)
    max_lat = min(90.0, lat + lat_delta)
    return f"{min_lon:.4f},{min_lat:.4f},{max_lon:.4f},{max_lat:.4f}"


def normalize_unit_to_ugm3(value: float, unit: str, parameter: str) -> Optional[float]:
    """Normalize pollutant concentrations to µg/m³ (and CO to mg/m³ for CPCB AQI)."""
    u = (unit or "").strip().lower()
    p = (parameter or "").strip().lower()
    if p not in {"pm25", "pm10", "no2", "so2", "co", "o3", "nh3", "pb"}:
        return None

    if u in {"µg/m³", "ug/m3", "µg/m3", "ug/m³", ""}:
        if p == "co":
            # CPCB CO breakpoints are in mg/m³
            return sanitize_concentration(value / 1000.0, max_val=200.0)
        return sanitize_concentration(value)

    if u in {"mg/m³", "mg/m3"}:
        if p == "co":
            return sanitize_concentration(value, max_val=200.0)
        return sanitize_concentration(value * 1000.0)

    if u == "ppm":
        mw = MOLECULAR_WEIGHTS.get(p)
        if mw:
            ugm3 = value * 1000.0 * mw / 24.45
            if p == "co":
                return sanitize_concentration(ugm3 / 1000.0, max_val=200.0)
            return sanitize_concentration(ugm3)

    if u == "ppb":
        mw = MOLECULAR_WEIGHTS.get(p)
        if mw:
            ugm3 = value * mw / 24.45
            if p == "co":
                return sanitize_concentration(ugm3 / 1000.0, max_val=200.0)
            return sanitize_concentration(ugm3)

    return sanitize_concentration(value)


async def fetch_openaq_stations(
    lat: float, lon: float
) -> Tuple[List[StationInfo], float, Optional[str]]:
    """Search OpenAQ v3 with expanding radius around target coordinates."""
    if not settings.OPENAQ_API_KEY:
        return (
            [],
            SEARCH_RADII_KM[-1],
            "OpenAQ v3 API key not configured (OPENAQ_API_KEY is empty). Live OpenAQ station lookup requires a free API key.",
        )

    cache_key = f"{round(lat, 2)}:{round(lon, 2)}"
    now = datetime.now(timezone.utc)
    if cache_key in _STATIONS_CACHE:
        cached_at, cached_stations, cached_rad, cached_err = _STATIONS_CACHE[cache_key]
        if (now - cached_at).total_seconds() < settings.CACHE_TTL_SECONDS:
            return [s.model_copy() for s in cached_stations], cached_rad, cached_err

    headers = {"X-API-Key": settings.OPENAQ_API_KEY, "Accept": "application/json"}
    found: List[StationInfo] = []
    used_radius = SEARCH_RADII_KM[0]
    cutoff_recent = now - timedelta(days=14)

    async with httpx.AsyncClient(timeout=settings.EXTERNAL_API_TIMEOUT_SECONDS) as client:
        for radius_km in SEARCH_RADII_KM:
            used_radius = radius_km
            bbox = _bbox_from_radius(lat, lon, radius_km)
            try:
                resp = await client.get(
                    f"{settings.OPENAQ_BASE_URL}/locations",
                    headers=headers,
                    params={"bbox": bbox, "limit": 40},
                )
                if resp.status_code in (401, 403):
                    return [], radius_km, f"OpenAQ authentication failed (HTTP {resp.status_code}). Check OPENAQ_API_KEY."
                resp.raise_for_status()
                results = resp.json().get("results", [])
            except Exception as exc:
                logger.warning("OpenAQ locations query failed at %s km: %s", radius_km, exc)
                return [], radius_km, f"OpenAQ service unavailable: {type(exc).__name__}"

            active_batch: List[StationInfo] = []
            stale_batch: List[StationInfo] = []
            for loc in results:
                coords = loc.get("coordinates") or {}
                slat = coords.get("latitude")
                slon = coords.get("longitude")
                if slat is None or slon is None:
                    continue
                sid = str(loc.get("id"))
                dist = round(haversine_km(lat, lon, float(slat), float(slon)), 2)

                dt_block = loc.get("datetimeLast")
                dt_last = dt_block.get("utc") if isinstance(dt_block, dict) else None
                last_obs = (
                    ensure_utc(datetime.fromisoformat(dt_last.replace("Z", "+00:00")))
                    if dt_last
                    else None
                )

                # Record sensor_id -> (parameter_name, units) mapping for OpenAQ v3 /latest lookups
                sensor_map: Dict[int, Tuple[str, str]] = {}
                for sensor in loc.get("sensors") or []:
                    if not isinstance(sensor, dict):
                        continue
                    s_id = sensor.get("id")
                    param = sensor.get("parameter")
                    if s_id is not None and isinstance(param, dict):
                        pname = str(param.get("name") or "").strip().lower()
                        punits = str(param.get("units") or "µg/m³")
                        if pname:
                            sensor_map[int(s_id)] = (pname, punits)
                if sensor_map:
                    _STATION_SENSOR_MAP[sid] = sensor_map

                is_recent = last_obs is not None and last_obs >= cutoff_recent
                st_info = StationInfo(
                    station_id=sid,
                    name=str(loc.get("name") or f"OpenAQ Station {sid}"),
                    source="openaq-v3",
                    latitude=float(slat),
                    longitude=float(slon),
                    distance_km=dist,
                    last_observed_at=last_obs,
                    quality_status="verified" if is_recent else "stale",
                )
                if is_recent:
                    active_batch.append(st_info)
                else:
                    stale_batch.append(st_info)

            if active_batch or (radius_km == SEARCH_RADII_KM[-1] and stale_batch):
                active_batch.sort(key=lambda s: s.distance_km)
                stale_batch.sort(key=lambda s: s.distance_km)
                found = active_batch + stale_batch
                break

    if not found:
        msg = f"No active OpenAQ monitoring stations found within {used_radius:.0f} km."
        _STATIONS_CACHE[cache_key] = (now, [], used_radius, msg)
        return [], used_radius, msg

    _STATIONS_CACHE[cache_key] = (now, found, used_radius, None)
    return [s.model_copy() for s in found], used_radius, None


async def fetch_openaq_latest_for_station(station: StationInfo) -> Dict[str, Any]:
    """Fetch latest sensor measurements for an OpenAQ v3 location ID."""
    if not settings.OPENAQ_API_KEY:
        return {}

    now = datetime.now(timezone.utc)
    if station.station_id in _LATEST_CACHE:
        cached_at, cached_data = _LATEST_CACHE[station.station_id]
        if (now - cached_at).total_seconds() < settings.CACHE_TTL_SECONDS:
            return dict(cached_data)

    headers = {"X-API-Key": settings.OPENAQ_API_KEY, "Accept": "application/json"}
    try:
        async with httpx.AsyncClient(timeout=settings.EXTERNAL_API_TIMEOUT_SECONDS) as client:
            resp = await client.get(
                f"{settings.OPENAQ_BASE_URL}/locations/{station.station_id}/latest",
                headers=headers,
            )
            resp.raise_for_status()
            results = resp.json().get("results", [])
    except Exception as exc:
        logger.warning("Failed fetching OpenAQ latest for station %s: %s", station.station_id, exc)
        return {}

    sensor_map = _STATION_SENSOR_MAP.get(station.station_id, {})
    parsed: Dict[str, Any] = {}
    latest_ts: Optional[datetime] = None

    for item in results:
        if not isinstance(item, dict):
            continue
        val = item.get("value")
        if val is None:
            continue

        pname = ""
        units = "µg/m³"

        # Primary OpenAQ v3 schema: sensorsId mapped via location's sensors metadata
        sensors_id = item.get("sensorsId")
        if sensors_id is not None and int(sensors_id) in sensor_map:
            pname, units = sensor_map[int(sensors_id)]
        else:
            param = item.get("parameter")
            if isinstance(param, dict):
                pname = str(param.get("name") or "").strip().lower()
                units = str(param.get("units") or "µg/m³")
            elif isinstance(param, str):
                pname = param.strip().lower()

        if pname in {"pm25", "pm10", "no2", "so2", "co", "o3", "nh3", "pb"}:
            norm = normalize_unit_to_ugm3(float(val), units, pname)
            if norm is not None:
                parsed[pname] = norm

        dt_block = item.get("datetime")
        dt_utc = dt_block.get("utc") if isinstance(dt_block, dict) else None
        if dt_utc:
            ts_val = ensure_utc(datetime.fromisoformat(dt_utc.replace("Z", "+00:00")))
            if latest_ts is None or ts_val > latest_ts:
                latest_ts = ts_val

    if latest_ts is not None:
        parsed["timestamp"] = latest_ts

    _LATEST_CACHE[station.station_id] = (now, parsed)
    return parsed


async def fetch_openaq_latest_batch(stations: List[StationInfo]) -> List[Dict[str, Any]]:
    """Concurrently fetch latest measurements for up to 3 nearest active stations."""
    targets = stations[:3]
    if not targets:
        return []
    return list(await asyncio.gather(*(fetch_openaq_latest_for_station(st) for st in targets)))


def persist_real_aq_observation(db: Session, station: StationInfo, latest: Dict[str, Any]) -> None:
    """Persist verified real OpenAQ observation into SQLite without duplicates."""
    ts = latest.get("timestamp") or station.last_observed_at
    if ts is None:
        return
    ts = ensure_utc(ts).replace(second=0, microsecond=0)
    exists = (
        db.query(AirQualityObservation.id)
        .filter(
            AirQualityObservation.station_id == station.station_id,
            AirQualityObservation.timestamp == ts,
            AirQualityObservation.data_mode == "REAL",
        )
        .first()
    )
    if exists:
        return
    db.add(
        AirQualityObservation(
            station_id=station.station_id,
            station_name=station.name,
            latitude=station.latitude,
            longitude=station.longitude,
            distance_km=station.distance_km,
            timestamp=ts,
            pm25=latest.get("pm25"),
            pm10=latest.get("pm10"),
            no2=latest.get("no2"),
            so2=latest.get("so2"),
            co=latest.get("co"),
            o3=latest.get("o3"),
            nh3=latest.get("nh3"),
            unit="µg/m³",
            source="openaq-v3",
            data_mode="REAL",
            quality_status="valid",
        )
    )
    db.commit()


def upsert_stations(db: Session, stations: List[StationInfo]) -> None:
    """Persist discovered external stations in SQLite."""
    for st in stations:
        existing = db.query(Station).filter(Station.external_id == st.station_id).first()
        if existing:
            existing.distance_km = st.distance_km
            existing.last_observed_at = st.last_observed_at
        else:
            db.add(
                Station(
                    external_id=st.station_id,
                    name=st.name,
                    source=st.source,
                    latitude=st.latitude,
                    longitude=st.longitude,
                    distance_km=st.distance_km,
                    is_active=True,
                    last_observed_at=st.last_observed_at,
                    parameters_json=json.dumps(["pm25", "pm10"]),
                )
            )
    db.commit()


def load_synthetic_series(limit: int = 168) -> pd.DataFrame:
    """Load explicitly labelled synthetic dataset CSV for demonstration when needed."""
    synth_path = DATA_DIR / "synthetic" / "gudlavalleru_synthetic_aq.csv"
    if not synth_path.exists():
        return pd.DataFrame()
    df = pd.read_csv(synth_path, parse_dates=["timestamp"])
    df["timestamp"] = pd.to_datetime(df["timestamp"], utc=True)
    df = df.sort_values("timestamp").tail(limit).reset_index(drop=True)
    return df


def seed_synthetic_observations_if_empty(db: Session, rows_to_seed: int = 168) -> int:
    """Seed recent synthetic demonstration observations into SQLite ONLY labelled as SYNTHETIC."""
    existing_count = (
        db.query(AirQualityObservation.id)
        .filter(AirQualityObservation.data_mode == "SYNTHETIC")
        .count()
    )
    if existing_count > 0:
        return 0
    df = load_synthetic_series(limit=rows_to_seed)
    if df.empty:
        return 0

    now = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
    max_ts = df["timestamp"].max()
    delta = now - max_ts
    inserted = 0
    for _, row in df.iterrows():
        ts = ensure_utc((row["timestamp"] + delta).to_pydatetime())
        db.add(
            AirQualityObservation(
                station_id=str(row.get("station_id", "SYNTHETIC_DEMO_REF")),
                station_name="Synthetic Development Reference (Non-Physical)",
                latitude=float(row["station_latitude"]),
                longitude=float(row["station_longitude"]),
                distance_km=float(row["station_distance_km"]),
                timestamp=ts,
                pm25=None if pd.isna(row["pm25"]) else round(float(row["pm25"]), 2),
                pm10=None if pd.isna(row["pm10"]) else round(float(row["pm10"]), 2),
                no2=None if pd.isna(row.get("no2")) else round(float(row["no2"]), 2),
                so2=None if pd.isna(row.get("so2")) else round(float(row["so2"]), 2),
                co=None if pd.isna(row.get("co")) else round(float(row["co"]), 2),
                o3=None if pd.isna(row.get("o3")) else round(float(row["o3"]), 2),
                unit="µg/m³",
                source="synthetic_generator",
                data_mode="SYNTHETIC",
                quality_status="synthetic_demo",
            )
        )
        inserted += 1
    db.commit()
    return inserted
