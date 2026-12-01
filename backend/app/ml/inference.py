"""Model artifact loading and next-hour inference with conformal uncertainty."""

import json
from pathlib import Path
from typing import Any, Dict, Optional

import joblib
import numpy as np
import pandas as pd
import torch

from app.config import ARTIFACTS_DIR
from app.ml.conformal import ConformalCalibrator
from app.ml.feature_engineering import build_supervised_dataset
from app.ml.train_lstm import SEQUENCE_LENGTH, SpatialTemporalFusionLSTM
from app.ml.spatial_features import SPATIAL_FEATURE_COLUMNS
from app.ml.train_lstm import TEMPORAL_SEQ_COLUMNS
from app.utils.logging_config import get_logger

logger = get_logger(__name__)


def get_registry_path() -> Path:
    return ARTIFACTS_DIR / "metadata" / "model_registry.json"


def load_model_registry() -> Optional[Dict[str, Any]]:
    """Load saved model registry JSON if training has been completed."""
    reg_path = get_registry_path()
    if not reg_path.exists():
        return None
    try:
        with reg_path.open("r", encoding="utf-8") as fh:
            return json.load(fh)
    except Exception as exc:
        logger.error("Failed loading model registry: %s", exc)
        return None


def resolve_artifact_path(stored_path: Optional[str], default_subdir: str) -> Optional[Path]:
    """Resolve artifact path portably across Windows/Linux relative or legacy absolute paths."""
    if not stored_path:
        return None
    p = Path(stored_path)
    if p.exists():
        return p
    rel = ARTIFACTS_DIR / stored_path.replace("\\", "/")
    if rel.exists():
        return rel
    # Fallback by filename (handles paths saved on another OS)
    filename = stored_path.replace("\\", "/").split("/")[-1]
    candidate = ARTIFACTS_DIR / default_subdir / filename
    return candidate if candidate.exists() else None


def models_are_ready() -> bool:
    """Return True only if registry and selected model artifacts exist on disk."""
    reg = load_model_registry()
    if not reg:
        return False
    pm25_path = resolve_artifact_path(
        reg.get("selected_models", {}).get("pm25", {}).get("artifact_path"), "models"
    )
    pm10_path = resolve_artifact_path(
        reg.get("selected_models", {}).get("pm10", {}).get("artifact_path"), "models"
    )
    scaler_path = resolve_artifact_path(reg.get("scaler_path"), "scalers")
    return pm25_path is not None and pm10_path is not None and scaler_path is not None


def _predict_single_target(
    model_info: Dict[str, Any],
    features_df: pd.DataFrame,
    scaler,
    feature_cols: list[str],
    target_idx: int,
) -> float:
    """Run inference using either sklearn/xgboost tabular artifact or PyTorch LSTM."""
    model_name = model_info["model_name"]
    artifact_path = resolve_artifact_path(model_info.get("artifact_path"), "models")
    if artifact_path is None:
        raise FileNotFoundError(f"Model artifact not found: {model_info.get('artifact_path')}")

    if model_name == "Spatial-Temporal LSTM":
        checkpoint = torch.load(artifact_path, map_location="cpu", weights_only=False)
        model = SpatialTemporalFusionLSTM(
            seq_input_dim=len(TEMPORAL_SEQ_COLUMNS),
            spatial_input_dim=len(SPATIAL_FEATURE_COLUMNS),
        )
        model.load_state_dict(checkpoint["state_dict"])
        model.eval()
        stats = checkpoint["stats"]

        if len(features_df) < SEQUENCE_LENGTH:
            # Repeat earliest row to pad sequence window if history < 24h
            pad_needed = SEQUENCE_LENGTH - len(features_df)
            pad_df = pd.concat([features_df.iloc[[0]]] * pad_needed + [features_df], ignore_index=True)
        else:
            pad_df = features_df.tail(SEQUENCE_LENGTH).reset_index(drop=True)

        seq_raw = pad_df[TEMPORAL_SEQ_COLUMNS].to_numpy(dtype=np.float32)
        spat_raw = pad_df[SPATIAL_FEATURE_COLUMNS].iloc[-1].to_numpy(dtype=np.float32)
        seq_norm = (seq_raw - stats["seq_mean"]) / stats["seq_std"]
        spat_norm = (spat_raw - stats["spat_mean"]) / stats["spat_std"]
        with torch.no_grad():
            pred_norm = model(
                torch.from_numpy(seq_norm).unsqueeze(0),
                torch.from_numpy(spat_norm).unsqueeze(0),
            ).numpy()[0]
        pred = pred_norm * stats["y_std"] + stats["y_mean"]
        return float(max(0.0, pred[target_idx]))

    # Tabular model (Random Forest or XGBoost)
    model = joblib.load(artifact_path)
    x_last = features_df[feature_cols].iloc[[-1]].to_numpy(dtype=float)
    x_scaled = scaler.transform(x_last)
    pred_val = float(model.predict(x_scaled)[0])
    return max(0.0, pred_val)


def run_next_hour_inference(history_df: pd.DataFrame) -> Dict[str, Any]:
    """Produce next-hour PM2.5 and PM10 point estimates and conformal prediction intervals."""
    reg = load_model_registry()
    if not reg or not models_are_ready():
        return {
            "status": "model_not_ready",
            "message": "Trained model artifacts not found. Run 'python scripts/train_all.py' inside backend/.",
        }

    if history_df.empty or len(history_df) < 3:
        return {
            "status": "insufficient_data",
            "message": "At least 3 recent hourly observations are required for lag/rolling feature inference.",
        }

    feat_df, feature_cols = build_supervised_dataset(history_df, for_inference=True)
    if feat_df.empty:
        return {
            "status": "insufficient_data",
            "message": "Unable to construct valid feature vector from recent observations.",
        }

    scaler_path = resolve_artifact_path(reg.get("scaler_path"), "scalers")
    if scaler_path is None:
        return {
            "status": "model_not_ready",
            "message": "Scaler artifact missing. Run 'python scripts/train_all.py' inside backend/.",
        }
    scaler = joblib.load(scaler_path)

    sel_pm25 = reg["selected_models"]["pm25"]
    sel_pm10 = reg["selected_models"]["pm10"]

    pm25_pt = _predict_single_target(sel_pm25, feat_df, scaler, feature_cols, target_idx=0)
    pm10_pt = _predict_single_target(sel_pm10, feat_df, scaler, feature_cols, target_idx=1)

    cal_pm25 = ConformalCalibrator.from_dict(reg["conformal"]["pm25"])
    cal_pm10 = ConformalCalibrator.from_dict(reg["conformal"]["pm10"])

    pm25_interval = cal_pm25.predict_interval(pm25_pt)
    pm10_interval = cal_pm10.predict_interval(pm10_pt)

    return {
        "status": "ready",
        "model_name": sel_pm25["model_name"],
        "model_version": reg["model_version"],
        "trained_on_synthetic": bool(reg.get("trained_on_synthetic", True)),
        "confidence_level": float(reg.get("confidence_level", 0.90)),
        "conformal_calibrated": bool(cal_pm25.calibrated and cal_pm10.calibrated),
        "pm25": pm25_interval,
        "pm10": pm10_interval,
        "pm10_model_name": sel_pm10["model_name"],
    }
