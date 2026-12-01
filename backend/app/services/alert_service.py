"""PneCare preventive respiratory exposure awareness & alert service."""

from datetime import datetime, timedelta, timezone
from typing import List, Optional

from sqlalchemy.orm import Session

from app.models import Notification, PneCarePreference
from app.schemas import (
    CurrentAirQualityResponse,
    NextHourPredictionResponse,
    PneCareAlertItem,
    PneCareAlertsResponse,
    PneCareSettingsSchema,
)
from app.utils.validators import ensure_utc

MEDICAL_DISCLAIMER = (
    "PneCare provides environmental exposure awareness and preventive guidance only. "
    "It is NOT a medical diagnosis or treatment tool. Do not alter prescribed medication "
    "doses based on this app; follow your clinician's asthma/respiratory action plan and seek "
    "medical care for severe or worsening symptoms."
)

SENSITIVITY_FACTOR = {
    "general": 1.0,
    "respiratory_sensitive": 0.85,
    "asthma_sensitive": 0.75,
    "chronic_lung": 0.65,
}


def get_or_create_preferences(db: Session) -> PneCarePreference:
    """Load default PneCare user preferences or create safe defaults."""
    pref = db.query(PneCarePreference).filter(PneCarePreference.profile_key == "default").first()
    if not pref:
        pref = PneCarePreference(profile_key="default")
        db.add(pref)
        db.commit()
        db.refresh(pref)
    return pref


def update_preferences(db: Session, payload: PneCareSettingsSchema) -> PneCarePreference:
    """Update PneCare preferences in SQLite."""
    pref = get_or_create_preferences(db)
    pref.enabled = payload.enabled
    pref.sensitivity_level = payload.sensitivity_level
    pref.in_app_notifications = payload.in_app_notifications
    pref.browser_notifications = payload.browser_notifications
    pref.pm25_threshold = payload.pm25_threshold
    pref.pm10_threshold = payload.pm10_threshold
    pref.aqi_threshold = payload.aqi_threshold
    pref.alert_on_predicted = payload.alert_on_predicted
    db.commit()
    db.refresh(pref)
    return pref


def _maybe_persist_alert(
    db: Session,
    alert_key: str,
    severity: str,
    title: str,
    message: str,
    basis: str,
    uncertainty_note: Optional[str],
    pm25_value: Optional[float],
    aqi_value: Optional[int],
    dedup_hours: int = 3,
) -> Optional[Notification]:
    """Persist alert only if an identical alert_key has not been fired recently."""
    cutoff = datetime.now(timezone.utc) - timedelta(hours=dedup_hours)
    recent = (
        db.query(Notification)
        .filter(Notification.alert_key == alert_key, Notification.created_at >= cutoff)
        .first()
    )
    if recent:
        return None
    notif = Notification(
        alert_key=alert_key,
        severity=severity,
        title=title,
        message=message,
        basis=basis,
        uncertainty_note=uncertainty_note,
        pm25_value=pm25_value,
        aqi_value=aqi_value,
    )
    db.add(notif)
    db.commit()
    db.refresh(notif)
    return notif


def evaluate_pnecare_alerts(
    db: Session,
    current_aq: CurrentAirQualityResponse,
    prediction: NextHourPredictionResponse,
) -> PneCareAlertsResponse:
    """Evaluate measured and predicted conditions against personalized sensitivity thresholds."""
    pref = get_or_create_preferences(db)
    factor = SENSITIVITY_FACTOR.get(pref.sensitivity_level, 0.85)
    eff_pm25_thresh = round(pref.pm25_threshold * factor, 1)
    eff_pm10_thresh = round(pref.pm10_threshold * factor, 1)

    risk_level = "Low"
    guidance: List[str] = [
        "Keep your prescribed rescue inhaler or clinician-provided respiratory action plan accessible.",
        "Monitor official CPCB / local air quality advisories alongside VayuNetra updates.",
    ]

    if pref.enabled:
        # 1. Check current observed/estimated PM2.5
        if current_aq.pm25 is not None and current_aq.pm25 >= eff_pm25_thresh:
            risk_level = "High" if current_aq.pm25 >= eff_pm25_thresh * 1.4 else "Elevated"
            basis_label = "measured" if current_aq.data_mode == "REAL" else "estimated"
            _maybe_persist_alert(
                db=db,
                alert_key=f"current_pm25_{risk_level.lower()}_{current_aq.data_mode}",
                severity="warning" if risk_level == "Elevated" else "high",
                title=f"Current PM2.5 ({current_aq.pm25:.1f} µg/m³) exceeds personalized threshold",
                message=(
                    f"Current PM2.5 ({current_aq.pm25:.1f} µg/m³; mode: {current_aq.data_mode}) "
                    f"exceeds your adjusted sensitivity threshold ({eff_pm25_thresh:.1f} µg/m³). "
                    "Consider reducing prolonged strenuous outdoor exertion."
                ),
                basis=basis_label,
                uncertainty_note=current_aq.monitoring_gap_notice,
                pm25_value=current_aq.pm25,
                aqi_value=current_aq.aqi.estimated_aqi,
            )

        # 2. Check next-hour predicted PM2.5 & upper conformal bound
        if pref.alert_on_predicted and prediction.status == "ready" and prediction.pm25 is not None:
            pred_pt = prediction.pm25.point_estimate
            pred_upper = prediction.pm25.upper_bound
            if pred_pt >= eff_pm25_thresh or (pred_upper is not None and pred_upper >= eff_pm25_thresh * 1.15):
                risk_level = "High" if pred_pt >= eff_pm25_thresh * 1.3 else max(risk_level, "Elevated")
                unc_note = (
                    f"Forecast conformal interval: {prediction.pm25.lower_bound}–{prediction.pm25.upper_bound} µg/m³ "
                    f"({int(prediction.confidence_level * 100)}% coverage)."
                    if prediction.conformal_calibrated
                    else "Conformal uncertainty interval unavailable."
                )
                _maybe_persist_alert(
                    db=db,
                    alert_key=f"predicted_pm25_{prediction.data_mode}",
                    severity="warning",
                    title=f"Next-Hour Forecast Alert: PM2.5 projected at {pred_pt:.1f} µg/m³",
                    message=(
                        f"Model ({prediction.model_name}, data mode: {prediction.data_mode}) predicts next-hour PM2.5 "
                        f"at {pred_pt:.1f} µg/m³ (threshold {eff_pm25_thresh:.1f} µg/m³). "
                        "Consider scheduling sensitive outdoor travel during lower-pollution periods."
                    ),
                    basis="predicted",
                    uncertainty_note=unc_note,
                    pm25_value=pred_pt,
                    aqi_value=prediction.estimated_aqi.estimated_aqi if prediction.estimated_aqi else None,
                )

    if risk_level in ("Elevated", "High"):
        guidance = [
            "Consider reducing prolonged or heavy outdoor exertion until particulate concentrations decrease.",
            "If you experience coughing, wheezing, or shortness of breath, follow your clinician's asthma/respiratory action plan and seek medical attention if symptoms worsen.",
            "Consider choosing low-exposure routes and wearing a well-fitted N95/KN95 particulate mask outdoors if advised by your clinician.",
            f"Personalized active PM2.5 threshold: {eff_pm25_thresh:.1f} µg/m³ | PM10 threshold: {eff_pm10_thresh:.1f} µg/m³.",
        ]

    history_rows = db.query(Notification).order_by(Notification.created_at.desc()).limit(25).all()
    items = [
        PneCareAlertItem(
            id=r.id,
            severity=r.severity,
            title=r.title,
            message=r.message,
            basis=r.basis,
            uncertainty_note=r.uncertainty_note,
            pm25_value=r.pm25_value,
            aqi_value=r.aqi_value,
            is_read=r.is_read,
            created_at=ensure_utc(r.created_at),
        )
        for r in history_rows
    ]

    return PneCareAlertsResponse(
        enabled=pref.enabled,
        sensitivity_level=pref.sensitivity_level,
        current_risk_level=risk_level,
        guidance=guidance,
        medical_disclaimer=MEDICAL_DISCLAIMER,
        active_alerts=[a for a in items if not a.is_read][:5],
        history=items,
    )


def create_test_alert(db: Session) -> PneCareAlertItem:
    """Create an explicitly labelled test notification for notification channel verification."""
    notif = Notification(
        alert_key=f"manual_test_{int(datetime.now(timezone.utc).timestamp())}",
        severity="info",
        title="PneCare Test Notification (Verification Only)",
        message="This is a user-triggered test notification confirming in-app and browser alert delivery. It does not represent a live pollution spike.",
        basis="test",
        uncertainty_note="User-triggered test alert.",
    )
    db.add(notif)
    db.commit()
    db.refresh(notif)
    return PneCareAlertItem(
        id=notif.id,
        severity=notif.severity,
        title=notif.title,
        message=notif.message,
        basis=notif.basis,
        uncertainty_note=notif.uncertainty_note,
        pm25_value=None,
        aqi_value=None,
        is_read=notif.is_read,
        created_at=ensure_utc(notif.created_at),
    )
