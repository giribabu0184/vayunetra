"""End-to-end feature engineering pipeline combining temporal, weather, and spatial features."""

from typing import List, Tuple

import numpy as np
import pandas as pd

from app.ml.preprocessing import clean_and_resample_hourly
from app.ml.spatial_features import SPATIAL_FEATURE_COLUMNS, add_spatial_features
from app.ml.temporal_features import TEMPORAL_FEATURE_COLUMNS, add_temporal_features

WEATHER_FEATURE_COLUMNS: List[str] = [
    "temperature_c",
    "humidity_pct",
    "wind_speed_ms",
    "wind_direction_sin",
    "wind_direction_cos",
    "pressure_hpa",
    "precipitation_mm",
    "solar_radiation_wm2",
]


def add_weather_derived_features(df: pd.DataFrame) -> pd.DataFrame:
    """Encode wind direction cyclically and fill benign defaults for missing meteorological fields."""
    out = df.copy()
    wdir = pd.to_numeric(out.get("wind_direction_deg", 0.0), errors="coerce").fillna(0.0)
    out["wind_direction_sin"] = np.sin(np.deg2rad(wdir))
    out["wind_direction_cos"] = np.cos(np.deg2rad(wdir))
    for col in ["temperature_c", "humidity_pct", "wind_speed_ms", "pressure_hpa", "precipitation_mm", "solar_radiation_wm2"]:
        if col not in out.columns:
            out[col] = 0.0
        out[col] = pd.to_numeric(out[col], errors="coerce").ffill().fillna(0.0)
    return out


ALL_FEATURE_COLUMNS: List[str] = (
    TEMPORAL_FEATURE_COLUMNS + WEATHER_FEATURE_COLUMNS + SPATIAL_FEATURE_COLUMNS
)


def build_supervised_dataset(raw_df: pd.DataFrame, for_inference: bool = False) -> Tuple[pd.DataFrame, List[str]]:
    """Transform cleaned raw time-series into supervised next-hour forecasting features.

    For training (for_inference=False), creates `target_pm25_next_1h` and `target_pm10_next_1h`
    using shift(-1) and drops any rows with missing features or targets.
    """
    df = clean_and_resample_hourly(raw_df)
    df = add_temporal_features(df)
    df = add_weather_derived_features(df)
    df = add_spatial_features(df)

    # Ensure causal fill for initial lag/nearby missing entries without leaking future
    for col in ALL_FEATURE_COLUMNS:
        if col not in df.columns:
            df[col] = 0.0

    if not for_inference:
        df["target_pm25_next_1h"] = df["pm25"].shift(-1)
        df["target_pm10_next_1h"] = df["pm10"].shift(-1)
        required = ALL_FEATURE_COLUMNS + ["target_pm25_next_1h", "target_pm10_next_1h"]
        df = df.dropna(subset=required).reset_index(drop=True)
    else:
        df[ALL_FEATURE_COLUMNS] = df[ALL_FEATURE_COLUMNS].ffill().fillna(0.0)

    return df, ALL_FEATURE_COLUMNS
