"""Prediction, model performance, and model management endpoints."""

from typing import List, Literal

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_data_mode_param, get_target_location
from app.ml.inference import load_model_registry, models_are_ready
from app.schemas import (
    ModelPerformanceResponse,
    NextHourPredictionResponse,
    PredictionHistoryPoint,
)
from app.services.prediction_service import (
    generate_next_hour_prediction,
    get_model_performance,
    get_prediction_history,
)

router = APIRouter(prefix="/api", tags=["Predictions & Models"])


@router.get("/predictions/next-hour", response_model=NextHourPredictionResponse)
async def get_next_hour_prediction(
    loc: tuple[float, float, str] = Depends(get_target_location),
    mode: Literal["auto", "real", "synthetic"] = Depends(get_data_mode_param),
    db: Session = Depends(get_db),
) -> NextHourPredictionResponse:
    """Generate next-hour PM2.5 and PM10 predictions with conformal intervals."""
    lat, lon, _ = loc
    return await generate_next_hour_prediction(db, lat, lon, requested_mode=mode)


@router.get("/predictions/history", response_model=List[PredictionHistoryPoint])
def read_prediction_history(limit: int = 48, db: Session = Depends(get_db)) -> List[PredictionHistoryPoint]:
    """Fetch recent stored prediction history."""
    return get_prediction_history(db, limit=max(1, min(200, limit)))


@router.get("/predictions/model-performance", response_model=ModelPerformanceResponse)
def read_model_performance(db: Session = Depends(get_db)) -> ModelPerformanceResponse:
    """Fetch comparative model evaluation metrics, feature importance, and conformal summary."""
    return get_model_performance(db)


@router.get("/model/status")
def get_model_status() -> dict:
    """Report model readiness, version, and registry metadata."""
    ready = models_are_ready()
    reg = load_model_registry()
    if not ready or not reg:
        return {
            "ready": False,
            "message": "Trained model artifacts missing. Run 'python scripts/train_all.py' inside backend/.",
        }
    return {
        "ready": True,
        "model_version": reg.get("model_version"),
        "trained_at_utc": reg.get("trained_at_utc"),
        "dataset_source": reg.get("dataset_source"),
        "trained_on_synthetic": reg.get("trained_on_synthetic"),
        "selected_models": reg.get("selected_models"),
        "conformal": reg.get("conformal"),
    }


@router.post("/model/retrain")
def retrain_models() -> dict:
    """Trigger synchronous retraining of all models and conformal calibrators."""
    from scripts.train_all import train_and_register_all

    registry = train_and_register_all()
    return {
        "status": "completed",
        "model_version": registry["model_version"],
        "dataset_source": registry["dataset_source"],
        "selected_models": registry["selected_models"],
    }
