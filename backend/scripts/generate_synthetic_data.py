"""Synthetic atmospheric dataset generator for pipeline development and testing.

IMPORTANT: Synthetic data is strictly labelled SYNTHETIC and is for development
and demonstration only. It does NOT establish real-world prediction accuracy.
"""

from datetime import datetime, timedelta, timezone
from pathlib import Path
import sys

import numpy as np
import pandas as pd

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from app.config import DATA_DIR  # noqa: E402
from app.utils.validators import haversine_km  # noqa: E402


def generate_synthetic_dataset(
    n_hours: int = 6000,
    target_lat: float = 16.35,
    target_lon: float = 81.05,
    seed: int = 42,
) -> Path:
    """Generate >= 5,000 realistic hourly observations with diurnal, seasonal, and weather correlations."""
    rng = np.random.default_rng(seed)
    end_dt = datetime(2026, 11, 30, 23, 0, tzinfo=timezone.utc)
    start_dt = end_dt - timedelta(hours=n_hours - 1)
    timestamps = pd.date_range(start=start_dt, periods=n_hours, freq="1h", tz="UTC")

    hours = timestamps.hour.to_numpy()
    day_of_year = timestamps.dayofyear.to_numpy()

    # Realistic Andhra Pradesh coastal-delta meteorology
    seasonal_temp = 29.5 + 4.5 * np.sin(2 * np.pi * (day_of_year - 95) / 365.0)
    diurnal_temp = 4.2 * np.sin(2 * np.pi * (hours - 9) / 24.0)
    temperature = seasonal_temp + diurnal_temp + rng.normal(0, 1.1, n_hours)

    humidity = np.clip(
        74.0 - 2.1 * (temperature - 28.0) + 8.0 * np.sin(2 * np.pi * (day_of_year - 200) / 365.0) + rng.normal(0, 4.5, n_hours),
        28.0,
        98.0,
    )
    wind_speed = np.clip(
        3.2 + 1.4 * np.sin(2 * np.pi * (hours - 11) / 24.0) + rng.gamma(1.6, 0.9, n_hours),
        0.3,
        14.0,
    )
    wind_direction = (140.0 + 55.0 * np.sin(2 * np.pi * day_of_year / 365.0) + rng.normal(0, 28.0, n_hours)) % 360.0
    pressure = 1011.0 - 4.0 * np.sin(2 * np.pi * (day_of_year - 150) / 365.0) + rng.normal(0, 1.6, n_hours)

    # Monsoon / convective rain bursts
    rain_prob = np.where((day_of_year >= 165) & (day_of_year <= 310), 0.16, 0.03)
    is_rain = rng.random(n_hours) < rain_prob
    rainfall = np.where(is_rain, rng.exponential(3.4, n_hours), 0.0)
    solar_radiation = np.maximum(
        0.0,
        780.0 * np.sin(np.pi * np.clip((hours - 6) / 12.0, 0.0, 1.0)) * (1.0 - 0.55 * is_rain)
        + rng.normal(0, 25.0, n_hours),
    )

    # Regional station coordinates (e.g., ~38 km away in Vijayawada/Machilipatnam corridor, labelled synthetic)
    station_lat = 16.5062
    station_lon = 80.6480
    station_dist = round(haversine_km(target_lat, target_lon, station_lat, station_lon), 2)

    # Rush hour + winter inversion + wind dispersion + rain washout + AR(1) persistence
    morning_peak = np.exp(-0.5 * ((hours - 8.5) / 2.2) ** 2)
    evening_peak = np.exp(-0.5 * ((hours - 20.0) / 2.6) ** 2)
    seasonal_pollution = 1.0 + 0.42 * np.cos(2 * np.pi * (day_of_year - 15) / 365.0)

    pm25 = np.zeros(n_hours, dtype=float)
    pm10 = np.zeros(n_hours, dtype=float)
    pm25[0] = 36.0
    pm10[0] = 64.0

    for t in range(1, n_hours):
        meteo_forcing = (
            18.0
            + 20.0 * morning_peak[t]
            + 24.0 * evening_peak[t]
            - 2.6 * wind_speed[t]
            + 0.14 * (humidity[t] - 60.0)
            - 3.8 * np.log1p(rainfall[t])
        ) * seasonal_pollution[t]
        pm25[t] = np.clip(0.68 * pm25[t - 1] + 0.32 * max(8.0, meteo_forcing) + rng.normal(0, 3.2), 6.0, 280.0)
        ratio = 1.62 + 0.18 * (wind_speed[t] / 5.0) + rng.normal(0, 0.08)
        pm10[t] = np.clip(0.62 * pm10[t - 1] + 0.38 * (pm25[t] * ratio) + rng.normal(0, 5.0), pm25[t] + 4.0, 460.0)

    # Auxiliary pollutants for CPCB multi-pollutant context (strictly synthetic)
    no2 = np.clip(14.0 + 18.0 * (morning_peak + evening_peak) - 1.1 * wind_speed + rng.normal(0, 3.0, n_hours), 4.0, 140.0)
    so2 = np.clip(8.5 + 0.08 * pm25 + rng.normal(0, 1.8, n_hours), 2.0, 65.0)
    co = np.clip(0.45 + 0.55 * (morning_peak + evening_peak) + 0.005 * pm25 + rng.normal(0, 0.08, n_hours), 0.1, 4.5)
    o3 = np.clip(22.0 + 0.055 * solar_radiation - 0.15 * no2 + rng.normal(0, 4.0, n_hours), 5.0, 145.0)

    # Nearby synthetic station observations correlated with target + spatial offset
    nearby_station_pm25 = np.clip(pm25 * 1.08 + rng.normal(0, 4.2, n_hours), 6.0, 310.0)
    nearby_station_pm10 = np.clip(pm10 * 1.06 + rng.normal(0, 6.5, n_hours), 12.0, 480.0)

    df = pd.DataFrame(
        {
            "timestamp": timestamps,
            "target_latitude": target_lat,
            "target_longitude": target_lon,
            "station_id": "SYNTHETIC_DEMO_REF",
            "station_latitude": station_lat,
            "station_longitude": station_lon,
            "station_distance_km": station_dist,
            "nearby_station_pm25": np.round(nearby_station_pm25, 2),
            "nearby_station_pm10": np.round(nearby_station_pm10, 2),
            "pm25": np.round(pm25, 2),
            "pm10": np.round(pm10, 2),
            "no2": np.round(no2, 2),
            "so2": np.round(so2, 2),
            "co": np.round(co, 3),
            "o3": np.round(o3, 2),
            "temperature_c": np.round(temperature, 2),
            "humidity_pct": np.round(humidity, 2),
            "wind_speed_ms": np.round(wind_speed, 2),
            "wind_direction_deg": np.round(wind_direction, 1),
            "pressure_hpa": np.round(pressure, 2),
            "precipitation_mm": np.round(rainfall, 2),
            "solar_radiation_wm2": np.round(solar_radiation, 1),
            "data_mode": "SYNTHETIC",
        }
    )

    # Inject realistic ~2% missingness in pollutant columns (to exercise causal imputation)
    miss_mask = rng.random(n_hours) < 0.02
    df.loc[miss_mask, "pm25"] = np.nan
    miss_mask_10 = rng.random(n_hours) < 0.02
    df.loc[miss_mask_10, "pm10"] = np.nan

    out_dir = DATA_DIR / "synthetic"
    out_dir.mkdir(parents=True, exist_ok=True)
    out_path = out_dir / "gudlavalleru_synthetic_aq.csv"
    df.to_csv(out_path, index=False)
    return out_path


if __name__ == "__main__":
    path = generate_synthetic_dataset()
    print(f"Generated synthetic dataset at {path}")
