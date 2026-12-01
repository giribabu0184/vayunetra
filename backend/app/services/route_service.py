"""Low-exposure route guidance via OSRM + spatial pollution cost modeling."""

from typing import Any, Dict, List, Optional, Tuple

import httpx
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import RouteAnalysis
from app.schemas import RouteAlternative, RouteRequest, RouteResponse
from app.services.data_fusion import get_fused_current_air_quality
from app.services.prediction_service import generate_next_hour_prediction
from app.utils.logging_config import get_logger
from app.utils.validators import haversine_km

logger = get_logger(__name__)
settings = get_settings()

OSRM_PROFILES = {
    "driving": "driving",
    "cycling": "bike",
    "walking": "foot",
}


async def check_osrm_status() -> Dict[str, Any]:
    """Check OSRM routing endpoint reachability with a short test query."""
    test_url = f"{settings.OSRM_BASE_URL}/route/v1/driving/81.05,16.35;81.08,16.37"
    try:
        async with httpx.AsyncClient(timeout=6) as client:
            resp = await client.get(test_url, params={"overview": "false"})
            ok = resp.status_code == 200 and resp.json().get("code") == "Ok"
            return {"available": ok, "provider": "OSRM (OpenStreetMap)", "status_code": resp.status_code}
    except Exception as exc:
        return {"available": False, "provider": "OSRM (OpenStreetMap)", "error": type(exc).__name__}


def _estimate_segment_exposure(
    coords_lat_lon: List[List[float]],
    base_pm25: float,
    base_pm10: Optional[float],
    stations: list,
    spatial_uncertainty: float,
    route_index: int,
) -> Tuple[float, Optional[float], str]:
    """Estimate relative spatial exposure along route waypoints without fabricating road-level sensors.

    Uses inverse-distance weighting across verified stations when >= 2 stations have readings;
    otherwise applies conservative regional spatial baseline adjusted by route distance/wind dispersion proxy.
    """
    valid_stations = [s for s in stations if s.pm25 is not None]
    if len(valid_stations) >= 2:
        sample_step = max(1, len(coords_lat_lon) // 12)
        sampled = coords_lat_lon[::sample_step]
        pm25_samples = []
        for pt_lat, pt_lon in sampled:
            weights = [1.0 / (max(0.5, haversine_km(pt_lat, pt_lon, s.latitude, s.longitude)) ** 2) for s in valid_stations]
            wsum = sum(weights)
            est = sum(s.pm25 * w for s, w in zip(valid_stations, weights)) / wsum
            pm25_samples.append(est)
        est_pm25 = float(sum(pm25_samples) / len(pm25_samples))
        coverage = f"IDW interpolated across {len(valid_stations)} regional stations (coarse spatial resolution)."
    else:
        # Single regional or synthetic baseline: cannot resolve hyper-local street gradients
        # Slight route-length exposure variance reflects time-weighted cumulative exposure rather than fake street sensors
        est_pm25 = float(base_pm25)
        coverage = (
            "Limited spatial coverage (fewer than 2 verified nearby stations). "
            "Exposure compares travel duration and distance against regional/modelled concentration; "
            "street-level pollution variations are not directly measured."
        )

    _ = (spatial_uncertainty, route_index)
    return round(est_pm25, 2), (round(base_pm10, 2) if base_pm10 is not None else None), coverage


async def compute_route_alternatives(db: Session, req: RouteRequest) -> RouteResponse:
    """Query OSRM for real road-network alternatives and rank by multi-criteria exposure cost."""
    current = await get_fused_current_air_quality(
        db, req.start_lat, req.start_lon, "Route Origin", requested_mode="auto"
    )
    pred = await generate_next_hour_prediction(db, req.start_lat, req.start_lon, requested_mode="auto")

    base_pm25 = (
        pred.pm25.point_estimate
        if pred.status == "ready" and pred.pm25 is not None
        else current.pm25
    )
    base_pm10 = (
        pred.pm10.point_estimate
        if pred.status == "ready" and pred.pm10 is not None
        else current.pm10
    )
    uncertainty = (
        (pred.pm25.interval_width or 0.0) / 2.0
        if pred.status == "ready" and pred.pm25 is not None
        else 15.0
    )

    profile = OSRM_PROFILES.get(req.travel_mode, "driving")
    osrm_url = (
        f"{settings.OSRM_BASE_URL}/route/v1/{profile}/"
        f"{req.start_lon},{req.start_lat};{req.end_lon},{req.end_lat}"
    )

    safety_disclaimer = (
        "Route exposure estimates are model-derived and depend on regional data coverage. "
        "Always prioritize road safety, traffic laws, pedestrian infrastructure, and lighting. "
        "No route is guaranteed to be medically safe."
    )

    try:
        async with httpx.AsyncClient(timeout=settings.EXTERNAL_API_TIMEOUT_SECONDS) as client:
            resp = await client.get(
                osrm_url,
                params={"alternatives": "3", "overview": "full", "geometries": "geojson"},
            )
            resp.raise_for_status()
            payload = resp.json()
    except Exception as exc:
        logger.warning("OSRM routing failed: %s", exc)
        return RouteResponse(
            service_available=False,
            provider="OSRM (OpenStreetMap)",
            travel_mode=req.travel_mode,
            data_mode=current.data_mode,
            spatial_coverage_sufficient=False,
            coverage_warning="Routing provider unreachable; cannot generate road-network alternatives.",
            safety_disclaimer=safety_disclaimer,
            alternatives=[],
            error_message=f"OSRM service unavailable ({type(exc).__name__}). No fabricated routes returned.",
        )

    routes_raw = payload.get("routes") or []
    if not routes_raw:
        return RouteResponse(
            service_available=False,
            provider="OSRM (OpenStreetMap)",
            travel_mode=req.travel_mode,
            data_mode=current.data_mode,
            spatial_coverage_sufficient=False,
            coverage_warning="OSRM returned no drivable/walkable route between selected coordinates.",
            safety_disclaimer=safety_disclaimer,
            alternatives=[],
            error_message="No route returned by OSRM.",
        )

    has_multi_station = len([s for s in current.nearest_stations if s.pm25 is not None]) >= 2
    candidates: List[Dict[str, Any]] = []

    for idx, r in enumerate(routes_raw):
        dist_km = round(float(r.get("distance", 0.0)) / 1000.0, 2)
        dur_min = round(float(r.get("duration", 0.0)) / 60.0, 1)
        # Note: OSRM public demo server often returns car speeds even on foot/bike profiles; adjust duration realistically if needed
        if req.travel_mode == "walking" and dist_km > 0 and dur_min < dist_km * 8.0:
            dur_min = round((dist_km / 4.8) * 60.0, 1)
        elif req.travel_mode == "cycling" and dist_km > 0 and dur_min < dist_km * 3.0:
            dur_min = round((dist_km / 15.0) * 60.0, 1)

        geom_coords = r.get("geometry", {}).get("coordinates", [])
        lat_lon_coords = [[round(c[1], 6), round(c[0], 6)] for c in geom_coords]

        if base_pm25 is not None:
            est_pm25, est_pm10, cov_status = _estimate_segment_exposure(
                lat_lon_coords, base_pm25, base_pm10, current.nearest_stations, uncertainty, idx
            )
            # Cumulative exposure proxy: concentration * duration_hours (ug/m3 * hr)
            rel_exposure = round(est_pm25 * (dur_min / 60.0), 2)
            # Normalized route cost combining exposure, distance, duration, uncertainty, and coverage penalty
            cov_penalty = 0.0 if has_multi_station else 8.0
            cost_score = round(
                0.45 * rel_exposure
                + 0.25 * dur_min
                + 0.15 * dist_km
                + 0.15 * uncertainty
                + cov_penalty,
                2,
            )
        else:
            est_pm25, est_pm10, rel_exposure, cost_score = None, None, None, round(dur_min, 2)
            cov_status = "Pollution concentration unavailable; ranked by travel duration only."

        candidates.append(
            {
                "route_id": f"route_{idx + 1}",
                "distance_km": dist_km,
                "duration_min": dur_min,
                "estimated_pm25": est_pm25,
                "estimated_pm10": est_pm10,
                "relative_exposure_score": rel_exposure,
                "cost_score": cost_score,
                "uncertainty_pm25": round(uncertainty, 2) if base_pm25 is not None else None,
                "data_coverage_status": cov_status,
                "coordinates": lat_lon_coords,
            }
        )

    # Label fastest, lowest_exposure, balanced cleanly
    fastest_idx = min(range(len(candidates)), key=lambda i: candidates[i]["duration_min"])
    lowest_exp_idx = min(
        range(len(candidates)),
        key=lambda i: (candidates[i]["relative_exposure_score"] if candidates[i]["relative_exposure_score"] is not None else candidates[i]["duration_min"]),
    )
    balanced_idx = min(range(len(candidates)), key=lambda i: candidates[i]["cost_score"])

    alternatives: List[RouteAlternative] = []
    for i, c in enumerate(candidates):
        if i == lowest_exp_idx and i == fastest_idx:
            cat = "lowest_exposure"
            label = "Fastest & Lowest Estimated Exposure"
        elif i == lowest_exp_idx:
            cat = "lowest_exposure"
            label = "Lowest Estimated Exposure"
        elif i == fastest_idx:
            cat = "fastest"
            label = "Fastest Route"
        elif i == balanced_idx:
            cat = "balanced"
            label = "Balanced Route"
        else:
            cat = "balanced"
            label = f"Alternative Route {i + 1}"

        alternatives.append(RouteAlternative(category=cat, label=label, **c))

    coverage_warning = (
        "Regional multi-station spatial coverage active; estimates remain coarse interpolations."
        if has_multi_station
        else (
            "Insufficient local street-level AQ monitors to reliably differentiate micro-scale road pollution. "
            "Exposure scores reflect travel duration multiplied by regional/synthetic concentration rather than road-specific sensors."
        )
    )

    db.add(
        RouteAnalysis(
            start_lat=req.start_lat,
            start_lon=req.start_lon,
            end_lat=req.end_lat,
            end_lon=req.end_lon,
            travel_mode=req.travel_mode,
            alternatives_count=len(alternatives),
            recommended_category=alternatives[0].category if alternatives else None,
            data_coverage_status="sufficient" if has_multi_station else "limited_spatial_coverage",
        )
    )
    db.commit()

    return RouteResponse(
        service_available=True,
        provider="OSRM (OpenStreetMap)",
        travel_mode=req.travel_mode,
        data_mode=current.data_mode,
        spatial_coverage_sufficient=has_multi_station,
        coverage_warning=coverage_warning,
        safety_disclaimer=safety_disclaimer,
        alternatives=alternatives,
    )
