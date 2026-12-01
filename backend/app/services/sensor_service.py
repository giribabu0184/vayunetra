"""Low-cost hardware sensor ingestion and timestamp-matched ML validation service."""

import csv
import io
from datetime import timedelta
from typing import Any, Dict, List

import numpy as np
from sqlalchemy.orm import Session

from app.models import Prediction, SensorDevice, SensorObservation
from app.schemas import SensorDeviceSummary, SensorIngestRequest, SensorValidationMetrics
from app.utils.validators import ensure_utc

CALIBRATION_DISCLAIMER = (
    "Low-cost optical particulate matter sensors (e.g., PMS5003/SDS011) are affected by relative humidity "
    "hygroscopic bias and require co-located calibration against regulatory reference monitors."
)


def ingest_sensor_observation(db: Session, payload: SensorIngestRequest) -> Dict[str, Any]:
    """Validate, register device if new, and store timestamp-normalized sensor observation."""
    ts = ensure_utc(payload.timestamp)

    device = db.query(SensorDevice).filter(SensorDevice.device_id == payload.device_id).first()
    if not device:
        device = SensorDevice(
            device_id=payload.device_id,
            latitude=payload.latitude,
            longitude=payload.longitude,
            status="online",
            firmware_version=payload.firmware_version,
            last_seen_at=ts,
        )
        db.add(device)
        db.commit()
        db.refresh(device)
    else:
        device.latitude = payload.latitude
        device.longitude = payload.longitude
        device.status = "online"
        device.last_seen_at = ts
        if payload.firmware_version:
            device.firmware_version = payload.firmware_version

    existing_obs = (
        db.query(SensorObservation)
        .filter(SensorObservation.device_id == payload.device_id, SensorObservation.timestamp == ts)
        .first()
    )
    if existing_obs:
        existing_obs.pm25 = payload.pm25
        existing_obs.pm10 = payload.pm10
        existing_obs.temperature = payload.temperature
        existing_obs.humidity = payload.humidity
        existing_obs.battery_voltage = payload.battery_voltage
        db.commit()
        return {"status": "updated", "device_id": payload.device_id, "timestamp": ts.isoformat()}

    obs = SensorObservation(
        device_pk=device.id,
        device_id=payload.device_id,
        timestamp=ts,
        latitude=payload.latitude,
        longitude=payload.longitude,
        pm25=payload.pm25,
        pm10=payload.pm10,
        temperature=payload.temperature,
        humidity=payload.humidity,
        battery_voltage=payload.battery_voltage,
    )
    db.add(obs)
    db.commit()
    return {"status": "ingested", "device_id": payload.device_id, "timestamp": ts.isoformat()}


def get_latest_sensors(db: Session) -> List[SensorDeviceSummary]:
    """Return all registered sensor devices and their most recent observations."""
    devices = db.query(SensorDevice).order_by(SensorDevice.last_seen_at.desc()).all()
    summaries: List[SensorDeviceSummary] = []
    for d in devices:
        latest = (
            db.query(SensorObservation)
            .filter(SensorObservation.device_id == d.device_id)
            .order_by(SensorObservation.timestamp.desc())
            .first()
        )
        summaries.append(
            SensorDeviceSummary(
                device_id=d.device_id,
                latitude=d.latitude,
                longitude=d.longitude,
                status=d.status,
                firmware_version=d.firmware_version,
                last_seen_at=ensure_utc(d.last_seen_at),
                latest_pm25=latest.pm25 if latest else None,
                latest_pm10=latest.pm10 if latest else None,
                latest_temperature=latest.temperature if latest else None,
                latest_humidity=latest.humidity if latest else None,
            )
        )
    return summaries


def get_sensor_history(db: Session, device_id: str | None = None, limit: int = 100) -> List[Dict[str, Any]]:
    """Return chronological sensor observations."""
    q = db.query(SensorObservation)
    if device_id:
        q = q.filter(SensorObservation.device_id == device_id)
    rows = q.order_by(SensorObservation.timestamp.desc()).limit(limit).all()
    return [
        {
            "device_id": r.device_id,
            "timestamp": ensure_utc(r.timestamp).isoformat(),
            "latitude": r.latitude,
            "longitude": r.longitude,
            "pm25": r.pm25,
            "pm10": r.pm10,
            "temperature": r.temperature,
            "humidity": r.humidity,
            "battery_voltage": r.battery_voltage,
        }
        for r in reversed(rows)
    ]


def compute_sensor_validation(
    db: Session, tolerance_minutes: int = 35
) -> SensorValidationMetrics:
    """Match sensor observations against ML predictions within strict timestamp tolerance."""
    sensor_rows = db.query(SensorObservation).order_by(SensorObservation.timestamp.asc()).all()
    pred_rows = db.query(Prediction).order_by(Prediction.target_timestamp.asc()).all()

    if not sensor_rows or not pred_rows:
        return SensorValidationMetrics(
            matched_pairs=0,
            tolerance_minutes=tolerance_minutes,
            calibration_disclaimer=CALIBRATION_DISCLAIMER,
            comparisons=[],
        )

    tol = timedelta(minutes=tolerance_minutes)
    comparisons: List[Dict[str, Any]] = []
    err_25, err_10 = [], []
    cov_25, cov_10 = [], []

    for s in sensor_rows:
        s_ts = ensure_utc(s.timestamp)
        best_pred = None
        best_delta = tol + timedelta(seconds=1)
        for p in pred_rows:
            p_ts = ensure_utc(p.target_timestamp)
            delta = abs(s_ts - p_ts)
            if delta <= tol and delta < best_delta:
                best_delta = delta
                best_pred = p

        if best_pred is None:
            continue

        pm25_err = round(s.pm25 - best_pred.pm25_point, 3)
        pm10_err = round(s.pm10 - best_pred.pm10_point, 3)
        err_25.append(pm25_err)
        err_10.append(pm10_err)

        in_25 = None
        if best_pred.pm25_lower is not None and best_pred.pm25_upper is not None:
            in_25 = best_pred.pm25_lower <= s.pm25 <= best_pred.pm25_upper
            cov_25.append(1.0 if in_25 else 0.0)

        in_10 = None
        if best_pred.pm10_lower is not None and best_pred.pm10_upper is not None:
            in_10 = best_pred.pm10_lower <= s.pm10 <= best_pred.pm10_upper
            cov_10.append(1.0 if in_10 else 0.0)

        comparisons.append(
            {
                "device_id": s.device_id,
                "sensor_timestamp": s_ts.isoformat(),
                "prediction_target_timestamp": ensure_utc(best_pred.target_timestamp).isoformat(),
                "time_diff_minutes": round(best_delta.total_seconds() / 60.0, 1),
                "sensor_pm25": s.pm25,
                "predicted_pm25": best_pred.pm25_point,
                "pm25_lower": best_pred.pm25_lower,
                "pm25_upper": best_pred.pm25_upper,
                "pm25_error": pm25_err,
                "pm25_in_interval": in_25,
                "sensor_pm10": s.pm10,
                "predicted_pm10": best_pred.pm10_point,
                "pm10_lower": best_pred.pm10_lower,
                "pm10_upper": best_pred.pm10_upper,
                "pm10_error": pm10_err,
                "pm10_in_interval": in_10,
                "model_name": best_pred.model_name,
            }
        )

    n = len(comparisons)
    return SensorValidationMetrics(
        matched_pairs=n,
        tolerance_minutes=tolerance_minutes,
        pm25_mae=round(float(np.mean(np.abs(err_25))), 3) if n > 0 else None,
        pm25_rmse=round(float(np.sqrt(np.mean(np.square(err_25)))), 3) if n > 0 else None,
        pm10_mae=round(float(np.mean(np.abs(err_10))), 3) if n > 0 else None,
        pm10_rmse=round(float(np.sqrt(np.mean(np.square(err_10)))), 3) if n > 0 else None,
        pm25_interval_coverage_pct=round(float(np.mean(cov_25) * 100.0), 1) if cov_25 else None,
        pm10_interval_coverage_pct=round(float(np.mean(cov_10) * 100.0), 1) if cov_10 else None,
        calibration_disclaimer=CALIBRATION_DISCLAIMER,
        comparisons=comparisons,
    )


def validation_report_to_csv(metrics: SensorValidationMetrics) -> str:
    """Serialize matched sensor validation pairs to CSV string."""
    output = io.StringIO()
    fieldnames = [
        "device_id",
        "sensor_timestamp",
        "prediction_target_timestamp",
        "time_diff_minutes",
        "sensor_pm25",
        "predicted_pm25",
        "pm25_lower",
        "pm25_upper",
        "pm25_error",
        "pm25_in_interval",
        "sensor_pm10",
        "predicted_pm10",
        "pm10_lower",
        "pm10_upper",
        "pm10_error",
        "pm10_in_interval",
        "model_name",
    ]
    writer = csv.DictWriter(output, fieldnames=fieldnames)
    writer.writeheader()
    for row in metrics.comparisons:
        writer.writerow(row)
    return output.getvalue()
