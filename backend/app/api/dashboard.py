"""Aggregated dashboard summary endpoint."""

from typing import Literal

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_data_mode_param, get_target_location
from app.services.alert_service import evaluate_pnecare_alerts
from app.services.data_fusion import get_fused_current_air_quality, get_fused_history
from app.services.prediction_service import (
    generate_next_hour_prediction,
    get_model_performance,
)

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("/summary")
async def get_dashboard_summary(
    loc: tuple[float, float, str] = Depends(get_target_location),
    mode: Literal["auto", "real", "synthetic"] = Depends(get_data_mode_param),
    db: Session = Depends(get_db),
) -> dict:
    """Return combined current air quality, weather, prediction, alerts, and history."""
    lat, lon, name = loc
    current = await get_fused_current_air_quality(db, lat, lon, name, requested_mode=mode)
    prediction = await generate_next_hour_prediction(db, lat, lon, requested_mode=mode)
    history_mode, history_points = await get_fused_history(db, lat, lon, hours=48, requested_mode=mode)
    pnecare = evaluate_pnecare_alerts(db, current, prediction)
    model_perf = get_model_performance(db)

    return {
        "current": current.model_dump(),
        "prediction": prediction.model_dump(),
        "history": {
            "data_mode": history_mode,
            "count": len(history_points),
            "points": [p.model_dump() for p in history_points],
        },
        "pnecare": pnecare.model_dump(),
        "model_status": {
            "ready": model_perf.models_ready,
            "selected_model_pm25": model_perf.selected_model_pm25,
            "selected_model_pm10": model_perf.selected_model_pm10,
            "trained_on_synthetic": model_perf.trained_on_synthetic,
        },
    }
