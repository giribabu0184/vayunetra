"""Causal time-series preprocessing, cleaning, outlier rules, and chronological splits."""

from dataclasses import dataclass
from typing import Dict, Tuple

import numpy as np
import pandas as pd
from sklearn.preprocessing import StandardScaler

# Documented physical-range outlier bounds
OUTLIER_BOUNDS: Dict[str, Tuple[float, float]] = {
    "pm25": (0.0, 999.0),
    "pm10": (0.0, 1500.0),
    "temperature_c": (-15.0, 55.0),
    "humidity_pct": (1.0, 100.0),
    "wind_speed_ms": (0.0, 45.0),
    "wind_direction_deg": (0.0, 360.0),
    "pressure_hpa": (850.0, 1060.0),
    "precipitation_mm": (0.0, 400.0),
    "solar_radiation_wm2": (0.0, 1400.0),
}


@dataclass
class ChronologicalSplits:
    """Strictly time-ordered dataset partitions (never randomly shuffled)."""

    train: pd.DataFrame
    val: pd.DataFrame
    cal: pd.DataFrame
    test: pd.DataFrame


def clean_and_resample_hourly(df: pd.DataFrame) -> pd.DataFrame:
    """Deduplicate, enforce UTC hourly index, filter outliers, and impute causally."""
    out = df.copy()
    out["timestamp"] = pd.to_datetime(out["timestamp"], utc=True)
    out = out.sort_values("timestamp").drop_duplicates(subset=["timestamp"], keep="last")

    # Resample to uniform 1-hour grid without touching future observations during imputation
    out = out.set_index("timestamp").resample("1h").first().reset_index()

    for col, (lo, hi) in OUTLIER_BOUNDS.items():
        if col in out.columns:
            out[col] = pd.to_numeric(out[col], errors="coerce")
            out.loc[(out[col] < lo) | (out[col] > hi), col] = np.nan

    # Causal forward-fill only (limit 6h) for covariates; drop rows where target itself is missing later
    numeric_cols = [c for c in out.columns if c in OUTLIER_BOUNDS or c.startswith("nearby_station_")]
    for col in numeric_cols:
        out[col] = out[col].ffill(limit=6)

    # Metadata columns forward-filled across hourly grid
    for meta_col in ["target_latitude", "target_longitude", "station_latitude", "station_longitude", "station_distance_km", "data_mode"]:
        if meta_col in out.columns:
            out[meta_col] = out[meta_col].ffill()

    return out


def split_chronological(
    df: pd.DataFrame,
    train_frac: float = 0.60,
    val_frac: float = 0.15,
    cal_frac: float = 0.125,
) -> ChronologicalSplits:
    """Split time-series strictly chronologically into Train / Validation / Calibration / Test."""
    n = len(df)
    i1 = int(n * train_frac)
    i2 = int(n * (train_frac + val_frac))
    i3 = int(n * (train_frac + val_frac + cal_frac))
    return ChronologicalSplits(
        train=df.iloc[:i1].copy().reset_index(drop=True),
        val=df.iloc[i1:i2].copy().reset_index(drop=True),
        cal=df.iloc[i2:i3].copy().reset_index(drop=True),
        test=df.iloc[i3:].copy().reset_index(drop=True),
    )


def fit_feature_scaler(train_df: pd.DataFrame, feature_cols: list[str]) -> StandardScaler:
    """Fit StandardScaler exclusively on the training partition."""
    scaler = StandardScaler()
    scaler.fit(train_df[feature_cols].to_numpy(dtype=float))
    return scaler
