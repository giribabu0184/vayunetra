"""Causal temporal feature engineering for hourly air quality forecasting."""

from typing import List

import numpy as np
import pandas as pd


def add_temporal_features(df: pd.DataFrame) -> pd.DataFrame:
    """Add calendar, cyclical, causal lag, and causal rolling statistics.

    All lag and rolling features use past/current observations only (shifted by >= 0
    relative to prediction issue time t, predicting t+1) to prevent future leakage.
    """
    out = df.copy()
    ts = pd.to_datetime(out["timestamp"], utc=True)

    out["hour"] = ts.dt.hour
    out["day"] = ts.dt.day
    out["month"] = ts.dt.month
    out["day_of_week"] = ts.dt.dayofweek
    out["is_weekend"] = (out["day_of_week"] >= 5).astype(int)

    out["hour_sin"] = np.sin(2.0 * np.pi * out["hour"] / 24.0)
    out["hour_cos"] = np.cos(2.0 * np.pi * out["hour"] / 24.0)
    out["month_sin"] = np.sin(2.0 * np.pi * out["month"] / 12.0)
    out["month_cos"] = np.cos(2.0 * np.pi * out["month"] / 12.0)

    # Current t and past lags (t-1, t-2, t-3, t-6, t-12, t-24) used to predict t+1
    for lag in [0, 1, 2, 3, 6, 12, 24]:
        suffix = "current" if lag == 0 else f"lag_{lag}h"
        out[f"pm25_{suffix}"] = out["pm25"].shift(lag)
        out[f"pm10_{suffix}"] = out["pm10"].shift(lag)

    # Causal rolling windows ending at t (inclusive of t, zero future values)
    for win in [3, 6, 24]:
        out[f"pm25_roll_mean_{win}h"] = out["pm25"].rolling(win, min_periods=1).mean()
        out[f"pm25_roll_std_{win}h"] = out["pm25"].rolling(win, min_periods=2).std().fillna(0.0)
        out[f"pm10_roll_mean_{win}h"] = out["pm10"].rolling(win, min_periods=1).mean()
        out[f"pm10_roll_std_{win}h"] = out["pm10"].rolling(win, min_periods=2).std().fillna(0.0)

    # Short-term trend (change over last 1h and 3h)
    out["pm25_diff_1h"] = out["pm25"] - out["pm25"].shift(1)
    out["pm10_diff_1h"] = out["pm10"] - out["pm10"].shift(1)
    out["pm25_diff_3h"] = out["pm25"] - out["pm25"].shift(3)
    return out


TEMPORAL_FEATURE_COLUMNS: List[str] = [
    "hour",
    "day",
    "month",
    "day_of_week",
    "is_weekend",
    "hour_sin",
    "hour_cos",
    "month_sin",
    "month_cos",
    "pm25_current",
    "pm25_lag_1h",
    "pm25_lag_2h",
    "pm25_lag_3h",
    "pm25_lag_6h",
    "pm25_lag_12h",
    "pm25_lag_24h",
    "pm10_current",
    "pm10_lag_1h",
    "pm10_lag_2h",
    "pm10_lag_3h",
    "pm10_lag_6h",
    "pm10_lag_12h",
    "pm10_lag_24h",
    "pm25_roll_mean_3h",
    "pm25_roll_std_3h",
    "pm25_roll_mean_6h",
    "pm25_roll_std_6h",
    "pm25_roll_mean_24h",
    "pm25_roll_std_24h",
    "pm10_roll_mean_3h",
    "pm10_roll_std_3h",
    "pm10_roll_mean_6h",
    "pm10_roll_std_6h",
    "pm10_roll_mean_24h",
    "pm10_roll_std_24h",
    "pm25_diff_1h",
    "pm10_diff_1h",
    "pm25_diff_3h",
]
