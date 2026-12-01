"""Low-cost hardware sensor ingestion, history, and ML validation endpoints."""

from typing import Optional

from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas import SensorIngestRequest, SensorValidationMetrics
from app.services.sensor_service import (
    compute_sensor_validation,
    get_latest_sensors,
    get_sensor_history,
    ingest_sensor_observation,
    validation_report_to_csv,
)

router = APIRouter(prefix="/api/sensors", tags=["Sensors & Validation"])


@router.post("/ingest", status_code=201)
def ingest_sensor_data(
    payload: SensorIngestRequest, db: Session = Depends(get_db)
) -> dict:
    """Ingest and validate a real low-cost hardware particulate sensor observation."""
    return ingest_sensor_observation(db, payload)


@router.get("/latest")
def read_latest_sensors(db: Session = Depends(get_db)) -> dict:
    """List registered sensor nodes and their latest observations."""
    devices = get_latest_sensors(db)
    return {"count": len(devices), "devices": [d.model_dump() for d in devices]}


@router.get("/history")
def read_sensor_history(
    device_id: Optional[str] = None,
    limit: int = 100,
    db: Session = Depends(get_db),
) -> dict:
    """Retrieve time-series history for registered sensors."""
    rows = get_sensor_history(db, device_id=device_id, limit=max(1, min(500, limit)))
    return {"count": len(rows), "observations": rows}


@router.get("/validation", response_model=SensorValidationMetrics)
def read_sensor_validation(
    tolerance_minutes: int = 35, db: Session = Depends(get_db)
) -> SensorValidationMetrics:
    """Compare timestamp-matched sensor readings against ML predictions."""
    return compute_sensor_validation(db, tolerance_minutes=max(5, min(120, tolerance_minutes)))


@router.get("/validation/csv")
def download_validation_csv(
    tolerance_minutes: int = 35, db: Session = Depends(get_db)
) -> Response:
    """Download timestamp-matched sensor validation report as CSV."""
    metrics = compute_sensor_validation(db, tolerance_minutes=max(5, min(120, tolerance_minutes)))
    csv_body = validation_report_to_csv(metrics)
    return Response(
        content=csv_body,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=vayunethra_sensor_validation.csv"},
    )
