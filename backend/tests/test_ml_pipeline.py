"""Tests for time-series preprocessing, chronological splits, and inference."""

import pandas as pd

from app.ml.feature_engineering import build_supervised_dataset
from app.ml.inference import load_model_registry, models_are_ready, run_next_hour_inference
from app.ml.preprocessing import split_chronological


def test_chronological_split_has_no_overlap_or_shuffling():
    ts = pd.date_range("2026-01-01", periods=200, freq="1h", tz="UTC")
    df = pd.DataFrame({"timestamp": ts, "pm25": range(200), "pm10": range(200)})
    splits = split_chronological(df)
    assert splits.train["timestamp"].max() < splits.val["timestamp"].min()
    assert splits.val["timestamp"].max() < splits.cal["timestamp"].min()
    assert splits.cal["timestamp"].max() < splits.test["timestamp"].min()


def test_trained_artifacts_and_inference():
    assert models_are_ready(), "Run scripts/train_all.py before running ML tests."
    reg = load_model_registry()
    assert reg is not None
    assert "pm25" in reg["selected_models"]
    assert "pm10" in reg["selected_models"]

    ts = pd.date_range("2026-11-28", periods=48, freq="1h", tz="UTC")
    hist = pd.DataFrame(
        {
            "timestamp": ts,
            "target_latitude": 16.35,
            "target_longitude": 81.05,
            "station_latitude": 16.5062,
            "station_longitude": 80.6480,
            "station_distance_km": 46.3,
            "nearby_station_pm25": [35.0 + (i % 6) for i in range(48)],
            "nearby_station_pm10": [62.0 + (i % 9) for i in range(48)],
            "pm25": [32.0 + (i % 5) for i in range(48)],
            "pm10": [58.0 + (i % 8) for i in range(48)],
            "temperature_c": 29.0,
            "humidity_pct": 66.0,
            "wind_speed_ms": 3.2,
            "wind_direction_deg": 140.0,
            "pressure_hpa": 1011.0,
            "precipitation_mm": 0.0,
            "solar_radiation_wm2": 300.0,
        }
    )
    feat_df, cols = build_supervised_dataset(hist, for_inference=True)
    assert len(feat_df) == 48
    assert len(cols) > 30

    res = run_next_hour_inference(hist)
    assert res["status"] == "ready"
    assert res["pm25"]["point_estimate"] >= 0.0
    assert res["pm10"]["point_estimate"] >= 0.0
    assert res["pm25"]["lower_bound"] <= res["pm25"]["point_estimate"] <= res["pm25"]["upper_bound"]
