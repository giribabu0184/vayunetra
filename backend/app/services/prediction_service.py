"""Prediction orchestration service connecting fused observations with ML inference."""

from datetime import datetime, timedelta, timezone
from typing import List, Literal

import pandas as pd
from sqlalchemy.orm import Session

from app.ml.inference import (
    load_model_registry,
    models_are_ready,
    run_next_hour_inference,
)
from app.models import AirQualityObservation, ModelMetadata, Prediction
from app.schemas import (
    DataMode,
    ModelPerformanceItem,
    ModelPerformanceResponse,
    NextHourPredictionResponse,
    PredictionHistoryPoint,
    PredictionInterval,
)
from app.services.aq_data_service import seed_synthetic_observations_if_empty
from app.services.aqi_service import calculate_indian_aqi
from app.services.weather_service import get_weather_with_fallback
from app.utils.validators import ensure_utc, haversine_km


async def generate_next_hour_prediction(
    db: Session,
    lat: float,
    lon: float,
    requested_mode: Literal["auto", "real", "synthetic"] = "auto",
) -> NextHourPredictionResponse:
    """Assemble recent time-series context and execute trained next-hour ML prediction."""
    now = datetime.now(timezone.utc)
    target_ts = (now.replace(minute=0, second=0, microsecond=0) + timedelta(hours=1))

    if not models_are_ready():
        return NextHourPredictionResponse(
            status="model_not_ready",
            message="Model artifacts are missing. Run 'python scripts/train_all.py' inside backend/.",
            target_latitude=lat,
            target_longitude=lon,
            issued_at_utc=now,
            target_timestamp_utc=target_ts,
            data_mode="SYNTHETIC",
            trained_on_synthetic=True,
            synthetic_warning="Models are not yet trained.",
            confidence_level=0.90,
            conformal_calibrated=False,
            calibration_note="Unavailable until models are trained.",
        )

    # Gather recent hourly history (prefer REAL if >= 6 consecutive observations exist)
    data_mode: DataMode = "SYNTHETIC"
    obs_rows: List[AirQualityObservation] = []
    if requested_mode != "synthetic":
        real_rows = (
            db.query(AirQualityObservation)
            .filter(AirQualityObservation.data_mode == "REAL")
            .order_by(AirQualityObservation.timestamp.desc())
            .limit(48)
            .all()
        )
        if len(real_rows) >= 6:
            obs_rows = real_rows
            data_mode = "REAL"
        elif requested_mode == "real":
            return NextHourPredictionResponse(
                status="insufficient_data",
                message=(
                    f"Real-only mode requested, but only {len(real_rows)} historical REAL "
                    "observation(s) stored (minimum 6 required for lag features)."
                ),
                target_latitude=lat,
                target_longitude=lon,
                issued_at_utc=now,
                target_timestamp_utc=target_ts,
                data_mode="REAL",
                trained_on_synthetic=True,
                confidence_level=0.90,
                conformal_calibrated=False,
                calibration_note="Insufficient real input sequence.",
            )
        else:
            # Cold-start MIXED mode: combine synthetic baseline history with available real readings
            seed_synthetic_observations_if_empty(db)
            synth_rows = (
                db.query(AirQualityObservation)
                .filter(AirQualityObservation.data_mode == "SYNTHETIC")
                .order_by(AirQualityObservation.timestamp.desc())
                .limit(48)
                .all()
            )
            valid_real = [r for r in real_rows if r.pm25 is not None and r.pm10 is not None]
            if valid_real and synth_rows:
                # Replace/anchor latest point(s) with real readings so inference reflects live levels
                obs_rows = valid_real + synth_rows[len(valid_real):]
                data_mode = "MIXED"
            else:
                obs_rows = synth_rows
                data_mode = "SYNTHETIC"
    else:
        seed_synthetic_observations_if_empty(db)
        obs_rows = (
            db.query(AirQualityObservation)
            .filter(AirQualityObservation.data_mode == "SYNTHETIC")
            .order_by(AirQualityObservation.timestamp.desc())
            .limit(48)
            .all()
        )
        data_mode = "SYNTHETIC"

    _, weather_rows, _ = await get_weather_with_fallback(db, lat, lon)
    if weather_rows and data_mode == "SYNTHETIC" and requested_mode == "auto":
        data_mode = "MIXED"
    weather_by_hr = {
        ensure_utc(w["timestamp"]).replace(minute=0, second=0, microsecond=0): w
        for w in weather_rows
    }

    records = []
    for obs in reversed(obs_rows):
        ts = ensure_utc(obs.timestamp).replace(minute=0, second=0, microsecond=0)
        w = weather_by_hr.get(ts, {})
        records.append(
            {
                "timestamp": ts,
                "target_latitude": lat,
                "target_longitude": lon,
                "station_latitude": obs.latitude,
                "station_longitude": obs.longitude,
                "station_distance_km": round(haversine_km(lat, lon, obs.latitude, obs.longitude), 2),
                "nearby_station_pm25": obs.pm25,
                "nearby_station_pm10": obs.pm10,
                "pm25": obs.pm25,
                "pm10": obs.pm10,
                "temperature_c": w.get("temperature_c", 29.0),
                "humidity_pct": w.get("humidity_pct", 68.0),
                "wind_speed_ms": w.get("wind_speed_ms", 3.0),
                "wind_direction_deg": w.get("wind_direction_deg", 140.0),
                "pressure_hpa": w.get("pressure_hpa", 1011.0),
                "precipitation_mm": w.get("precipitation_mm", 0.0),
                "solar_radiation_wm2": w.get("solar_radiation_wm2", 250.0),
                "data_mode": data_mode,
            }
        )

    hist_df = pd.DataFrame(records)
    inf = run_next_hour_inference(hist_df)

    if inf["status"] != "ready":
        return NextHourPredictionResponse(
            status=inf["status"],
            message=inf.get("message"),
            target_latitude=lat,
            target_longitude=lon,
            issued_at_utc=now,
            target_timestamp_utc=target_ts,
            data_mode=data_mode,
            trained_on_synthetic=True,
            confidence_level=0.90,
            conformal_calibrated=False,
            calibration_note=inf.get("message", "Inference unavailable."),
        )

    pm25_i = PredictionInterval(**inf["pm25"])
    pm10_i = PredictionInterval(**inf["pm10"])
    est_aqi = calculate_indian_aqi(
        pm25=pm25_i.point_estimate,
        pm10=pm10_i.point_estimate,
        context_label="forecast",
    )

    trained_on_synth = bool(inf["trained_on_synthetic"])
    synth_warn = (
        "Model was trained on SYNTHETIC development data because dense historical ground measurements "
        "were unavailable for this location. Forecasts demonstrate pipeline capability and do not establish real-world accuracy."
        if trained_on_synth
        else None
    )

    cal_note = (
        f"Split conformal {int(inf['confidence_level'] * 100)}% prediction interval calibrated on held-out calibration partition."
        if inf["conformal_calibrated"]
        else "Calibrated conformal intervals are unavailable due to insufficient calibration samples."
    )

    # Persist forecast to SQLite for history and sensor validation matching
    last_obs_ts = ensure_utc(obs_rows[0].timestamp)
    target_ts = last_obs_ts.replace(minute=0, second=0, microsecond=0) + timedelta(hours=1)
    db.add(
        Prediction(
            target_latitude=lat,
            target_longitude=lon,
            target_timestamp=target_ts,
            issued_at=now,
            horizon_hours=1,
            pm25_point=pm25_i.point_estimate,
            pm25_lower=pm25_i.lower_bound,
            pm25_upper=pm25_i.upper_bound,
            pm10_point=pm10_i.point_estimate,
            pm10_lower=pm10_i.lower_bound,
            pm10_upper=pm10_i.upper_bound,
            estimated_aqi=est_aqi.estimated_aqi,
            aqi_category=est_aqi.category,
            confidence_level=inf["confidence_level"],
            conformal_calibrated=inf["conformal_calibrated"],
            model_name=inf["model_name"],
            model_version=inf["model_version"],
            data_mode=data_mode,
            trained_on_synthetic=trained_on_synth,
        )
    )
    db.commit()

    return NextHourPredictionResponse(
        status="ready",
        target_latitude=lat,
        target_longitude=lon,
        issued_at_utc=now,
        target_timestamp_utc=target_ts,
        horizon_hours=1,
        model_name=inf["model_name"],
        model_version=inf["model_version"],
        data_mode=data_mode,
        trained_on_synthetic=trained_on_synth,
        synthetic_warning=synth_warn,
        confidence_level=inf["confidence_level"],
        conformal_calibrated=inf["conformal_calibrated"],
        calibration_note=cal_note,
        pm25=pm25_i,
        pm10=pm10_i,
        estimated_aqi=est_aqi,
    )


def get_prediction_history(db: Session, limit: int = 48) -> List[PredictionHistoryPoint]:
    """Retrieve recent stored predictions ordered chronologically."""
    rows = db.query(Prediction).order_by(Prediction.issued_at.desc()).limit(limit).all()
    return [
        PredictionHistoryPoint(
            target_timestamp=ensure_utc(r.target_timestamp),
            issued_at=ensure_utc(r.issued_at),
            pm25_point=r.pm25_point,
            pm25_lower=r.pm25_lower,
            pm25_upper=r.pm25_upper,
            pm10_point=r.pm10_point,
            pm10_lower=r.pm10_lower,
            pm10_upper=r.pm10_upper,
            estimated_aqi=r.estimated_aqi,
            model_name=r.model_name,
            data_mode=r.data_mode,
        )
        for r in reversed(rows)
    ]


def get_model_performance(db: Session) -> ModelPerformanceResponse:
    """Return comparison metrics, feature importance, conformal summary, and test diagnostics."""
    reg = load_model_registry()
    if not reg or not models_are_ready():
        return ModelPerformanceResponse(
            models_ready=False,
            trained_on_synthetic=True,
            synthetic_warning="No trained models registered yet. Run 'python scripts/train_all.py'.",
            models=[],
        )

    db_rows = db.query(ModelMetadata).all()
    if db_rows:
        items = [
            ModelPerformanceItem(
                model_name=r.model_name,
                model_version=r.model_version,
                target_variable=r.target_variable,
                is_selected=r.is_selected,
                status=r.status,
                mae=r.mae,
                rmse=r.rmse,
                r2=r.r2,
                mape=r.mape,
                dataset_source=r.dataset_source,
                train_samples=r.train_samples,
                val_samples=r.val_samples,
                cal_samples=r.cal_samples,
                test_samples=r.test_samples,
                trained_at=ensure_utc(r.trained_at),
            )
            for r in db_rows
        ]
    else:
        splits = reg.get("splits", {})
        trained_at = datetime.fromisoformat(reg["trained_at_utc"])
        items = [
            ModelPerformanceItem(
                model_name=c["model_name"],
                model_version=reg["model_version"],
                target_variable=c["target_variable"],
                is_selected=bool(c.get("is_selected", False)),
                status=c["status"],
                mae=c.get("mae"),
                rmse=c.get("rmse"),
                r2=c.get("r2"),
                mape=c.get("mape"),
                dataset_source=reg["dataset_source"],
                train_samples=splits.get("train", 0),
                val_samples=splits.get("val", 0),
                cal_samples=splits.get("cal", 0),
                test_samples=splits.get("test", 0),
                trained_at=trained_at,
            )
            for c in reg.get("comparison", [])
        ]

    trained_on_synth = bool(reg.get("trained_on_synthetic", True))
    return ModelPerformanceResponse(
        models_ready=True,
        selected_model_pm25=reg["selected_models"]["pm25"]["model_name"],
        selected_model_pm10=reg["selected_models"]["pm10"]["model_name"],
        trained_on_synthetic=trained_on_synth,
        synthetic_warning=(
            "Metrics reflect evaluation on SYNTHETIC development data and do not validate real-world sensor accuracy."
            if trained_on_synth
            else None
        ),
        models=items,
        feature_importance=reg.get("feature_importance", []),
        evaluation_samples=reg.get("evaluation_samples", []),
        conformal_summary=reg.get("conformal", {}),
    )
