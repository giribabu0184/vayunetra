"""Spatial feature engineering for multi-station and target-site fusion."""

from typing import List

import numpy as np
import pandas as pd

from app.utils.validators import haversine_km


def inverse_distance_weight(values: List[float], distances_km: List[float], power: float = 2.0) -> float:
    """Compute IDW spatial estimate.

    Limitation: IDW assumes isotropic spatial smoothness and ignores wind-plume advection,
    topography, and hyper-local emission hotspots (e.g., highway intersections).
    """
    valid = [(v, max(d, 0.1)) for v, d in zip(values, distances_km) if v is not None and not np.isnan(v)]
    if not valid:
        return float("nan")
    weights = [1.0 / (d ** power) for _, d in valid]
    total_w = sum(weights)
    return float(sum(v * w for (v, _), w in zip(valid, weights)) / total_w)


def add_spatial_features(df: pd.DataFrame) -> pd.DataFrame:
    """Add station distance, spatial pollution proxy, station count, and observation age."""
    out = df.copy()
    if "station_latitude" not in out.columns:
        out["station_latitude"] = out.get("target_latitude", 16.35)
    if "station_longitude" not in out.columns:
        out["station_longitude"] = out.get("target_longitude", 81.05)

    if "station_distance_km" not in out.columns:
        out["station_distance_km"] = [
            round(
                haversine_km(
                    float(row.get("target_latitude", 16.35)),
                    float(row.get("target_longitude", 81.05)),
                    float(row["station_latitude"]),
                    float(row["station_longitude"]),
                ),
                2,
            )
            for _, row in out.iterrows()
        ]

    if "nearby_station_pm25" not in out.columns:
        out["nearby_station_pm25"] = out["pm25"]
    if "nearby_station_pm10" not in out.columns:
        out["nearby_station_pm10"] = out["pm10"]

    # Distance decay weight (Gaussian kernel over km)
    out["spatial_weight"] = np.exp(-0.5 * (out["station_distance_km"] / 35.0) ** 2)
    out["idw_pm25_estimate"] = out["nearby_station_pm25"]
    out["idw_pm10_estimate"] = out["nearby_station_pm10"]
    out["available_station_count"] = np.where(out["nearby_station_pm25"].notna(), 1, 0)
    out["station_obs_age_hours"] = out.get("station_obs_age_hours", 0.0)
    return out


SPATIAL_FEATURE_COLUMNS: List[str] = [
    "station_latitude",
    "station_longitude",
    "station_distance_km",
    "nearby_station_pm25",
    "nearby_station_pm10",
    "spatial_weight",
    "idw_pm25_estimate",
    "idw_pm10_estimate",
    "available_station_count",
    "station_obs_age_hours",
]
