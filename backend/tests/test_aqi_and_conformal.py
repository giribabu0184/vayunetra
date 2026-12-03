"""Unit tests for CPCB Indian AQI calculation and Split Conformal Prediction."""

import numpy as np

from app.ml.conformal import ConformalCalibrator
from app.services.aqi_service import calculate_indian_aqi, compute_sub_index


def test_cpcb_subindex_breakpoints():
    assert compute_sub_index("pm25", 0.0) == 0
    assert compute_sub_index("pm25", 30.0) == 50
    assert compute_sub_index("pm25", 60.0) == 100
    assert compute_sub_index("pm25", 90.0) == 200
    assert compute_sub_index("pm10", 100.0) == 100
    assert compute_sub_index("pm25", -5.0) is None


def test_partial_aqi_is_explicitly_labelled():
    res = calculate_indian_aqi(pm25=45.0, pm10=80.0)
    assert res.is_partial_estimate is True
    assert res.estimated_aqi is not None
    assert res.driving_pollutant in {"PM25", "PM10"}
    assert "NO2" in res.missing_pollutants
    assert "Estimated/Partial AQI" in res.methodology_note


def test_full_cpcb_aqi_meets_minimum_pollutants():
    res = calculate_indian_aqi(pm25=90.0, pm10=120.0, no2=40.0, so2=20.0)
    assert res.is_partial_estimate is False
    assert res.estimated_aqi == 200
    assert res.category == "Moderately Polluted"
    assert res.driving_pollutant == "PM25"


def test_conformal_calibration_and_nonnegative_clamping():
    rng = np.random.default_rng(123)
    y_true = np.linspace(10.0, 50.0, 100)
    y_pred = y_true + rng.normal(0.0, 3.0, 100)
    cal = ConformalCalibrator(coverage_level=0.90, quantile_radius=None, n_calibration=0).fit(y_true, y_pred)
    assert cal.calibrated is True
    assert cal.quantile_radius is not None and cal.quantile_radius > 0.0

    # Near zero prediction must clamp lower bound to 0.0
    low_iv = cal.predict_interval(1.0)
    assert low_iv["lower_bound"] == 0.0
    assert low_iv["upper_bound"] > low_iv["point_estimate"]


def test_forecast_aqi_distinguished_with_plain_language():
    res = calculate_indian_aqi(pm25=36.0, pm10=70.0, context_label="forecast")
    assert res.is_partial_estimate is True
    assert res.estimated_aqi is not None
    assert "Forecast Estimated/Partial AQI" in res.methodology_note
    assert res.plain_language_summary is not None
    assert "not an official station AQI" in res.plain_language_summary


def test_conformal_insufficient_calibration_samples():
    y_true = np.array([20.0, 25.0, 30.0])
    y_pred = np.array([21.0, 24.0, 29.0])
    cal = ConformalCalibrator(coverage_level=0.90, quantile_radius=None, n_calibration=0).fit(y_true, y_pred)
    assert cal.calibrated is False
    iv = cal.predict_interval(25.0)
    assert iv["lower_bound"] is None
    assert iv["upper_bound"] is None
