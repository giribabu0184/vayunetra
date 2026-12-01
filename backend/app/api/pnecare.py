"""PneCare respiratory exposure guidance and alert management endpoints."""

from typing import Literal

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_data_mode_param, get_target_location
from app.models import Notification
from app.schemas import PneCareAlertsResponse, PneCareSettingsSchema
from app.services.alert_service import (
    create_test_alert,
    evaluate_pnecare_alerts,
    get_or_create_preferences,
    update_preferences,
)
from app.services.data_fusion import get_fused_current_air_quality
from app.services.prediction_service import generate_next_hour_prediction

router = APIRouter(prefix="/api/pnecare", tags=["PneCare"])


@router.get("/settings", response_model=PneCareSettingsSchema)
def read_pnecare_settings(db: Session = Depends(get_db)) -> PneCareSettingsSchema:
    """Retrieve stored PneCare sensitivity and notification settings."""
    pref = get_or_create_preferences(db)
    return PneCareSettingsSchema(
        enabled=pref.enabled,
        sensitivity_level=pref.sensitivity_level,
        in_app_notifications=pref.in_app_notifications,
        browser_notifications=pref.browser_notifications,
        pm25_threshold=pref.pm25_threshold,
        pm10_threshold=pref.pm10_threshold,
        aqi_threshold=pref.aqi_threshold,
        alert_on_predicted=pref.alert_on_predicted,
    )


@router.post("/settings", response_model=PneCareSettingsSchema)
def save_pnecare_settings(
    payload: PneCareSettingsSchema, db: Session = Depends(get_db)
) -> PneCareSettingsSchema:
    """Persist updated PneCare preferences."""
    pref = update_preferences(db, payload)
    return PneCareSettingsSchema(
        enabled=pref.enabled,
        sensitivity_level=pref.sensitivity_level,
        in_app_notifications=pref.in_app_notifications,
        browser_notifications=pref.browser_notifications,
        pm25_threshold=pref.pm25_threshold,
        pm10_threshold=pref.pm10_threshold,
        aqi_threshold=pref.aqi_threshold,
        alert_on_predicted=pref.alert_on_predicted,
    )


@router.get("/alerts", response_model=PneCareAlertsResponse)
async def get_pnecare_alerts(
    loc: tuple[float, float, str] = Depends(get_target_location),
    mode: Literal["auto", "real", "synthetic"] = Depends(get_data_mode_param),
    db: Session = Depends(get_db),
) -> PneCareAlertsResponse:
    """Evaluate measured and predicted air quality against PneCare thresholds."""
    lat, lon, name = loc
    current = await get_fused_current_air_quality(db, lat, lon, name, requested_mode=mode)
    prediction = await generate_next_hour_prediction(db, lat, lon, requested_mode=mode)
    return evaluate_pnecare_alerts(db, current, prediction)


@router.post("/alerts/test")
def trigger_test_alert(db: Session = Depends(get_db)) -> dict:
    """Create a clearly labelled test notification to verify delivery."""
    item = create_test_alert(db)
    return {"status": "created", "alert": item.model_dump()}


@router.post("/alerts/mark-read")
def mark_all_alerts_read(db: Session = Depends(get_db)) -> dict:
    """Mark all stored notifications as read."""
    db.query(Notification).update({Notification.is_read: True})
    db.commit()
    return {"status": "ok"}
