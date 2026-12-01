"""Single-entry-point ML training, calibration, evaluation, and registry pipeline."""

from datetime import datetime, timezone
import json
from pathlib import Path
import sys
from typing import Any, Dict, List

import joblib
import numpy as np
import torch

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from app.config import ARTIFACTS_DIR, get_settings  # noqa: E402
from app.database import SessionLocal, init_db  # noqa: E402
from app.ml.conformal import ConformalCalibrator  # noqa: E402
from app.ml.evaluate import compute_regression_metrics, save_evaluation_plots  # noqa: E402
from app.ml.preprocessing import fit_feature_scaler, split_chronological  # noqa: E402
from app.ml.train_baseline import evaluate_persistence_baseline, train_random_forest  # noqa: E402
from app.ml.train_lstm import (  # noqa: E402
    SEQUENCE_LENGTH,
    predict_lstm_dataframe,
    train_spatial_temporal_lstm,
)
from app.ml.train_xgboost import train_xgboost_model  # noqa: E402
from app.models import ModelMetadata  # noqa: E402
from scripts.preprocess_data import run_preprocessing  # noqa: E402


def train_and_register_all() -> Dict[str, Any]:
    """Execute full preprocessing, model training, conformal calibration, and registry save."""
    settings = get_settings()
    init_db()

    models_dir = ARTIFACTS_DIR / "models"
    scalers_dir = ARTIFACTS_DIR / "scalers"
    meta_dir = ARTIFACTS_DIR / "metadata"
    for d in (models_dir, scalers_dir, meta_dir):
        d.mkdir(parents=True, exist_ok=True)

    sup_df, feature_cols, dataset_source = run_preprocessing()
    trained_on_synthetic = dataset_source == "SYNTHETIC"
    model_version = datetime.now(timezone.utc).strftime("v%Y%m%d_%H%M%S")

    splits = split_chronological(sup_df)
    scaler = fit_feature_scaler(splits.train, feature_cols)
    scaler_path = scalers_dir / "feature_scaler.joblib"
    joblib.dump(scaler, scaler_path)

    X_tr = scaler.transform(splits.train[feature_cols].to_numpy(dtype=float))
    X_va = scaler.transform(splits.val[feature_cols].to_numpy(dtype=float))
    X_ca = scaler.transform(splits.cal[feature_cols].to_numpy(dtype=float))
    X_te = scaler.transform(splits.test[feature_cols].to_numpy(dtype=float))

    y_tr_25 = splits.train["target_pm25_next_1h"].to_numpy(dtype=float)
    y_va_25 = splits.val["target_pm25_next_1h"].to_numpy(dtype=float)
    y_ca_25 = splits.cal["target_pm25_next_1h"].to_numpy(dtype=float)
    y_te_25 = splits.test["target_pm25_next_1h"].to_numpy(dtype=float)

    y_tr_10 = splits.train["target_pm10_next_1h"].to_numpy(dtype=float)
    y_va_10 = splits.val["target_pm10_next_1h"].to_numpy(dtype=float)
    y_ca_10 = splits.cal["target_pm10_next_1h"].to_numpy(dtype=float)
    y_te_10 = splits.test["target_pm10_next_1h"].to_numpy(dtype=float)

    comparison_records: List[Dict[str, Any]] = []
    candidate_models: Dict[str, Dict[str, Any]] = {"pm25": {}, "pm10": {}}

    # 1. Persistence Baseline
    pers_25 = evaluate_persistence_baseline(splits.test, "pm25_current", "target_pm25_next_1h")
    pers_10 = evaluate_persistence_baseline(splits.test, "pm10_current", "target_pm10_next_1h")
    comparison_records.append(
        {
            "model_name": "Persistence Baseline",
            "target_variable": "pm25",
            "status": "trained",
            **compute_regression_metrics(y_te_25, pers_25),
            "artifact_path": None,
        }
    )
    comparison_records.append(
        {
            "model_name": "Persistence Baseline",
            "target_variable": "pm10",
            "status": "trained",
            **compute_regression_metrics(y_te_10, pers_10),
            "artifact_path": None,
        }
    )

    # 2. Random Forest
    rf_25, rf_25_params, rf_25_imp = train_random_forest(X_tr, y_tr_25, X_va, y_va_25, feature_cols)
    rf_10, rf_10_params, _ = train_random_forest(X_tr, y_tr_10, X_va, y_va_10, feature_cols)
    rf_25_path = models_dir / "random_forest_pm25.joblib"
    rf_10_path = models_dir / "random_forest_pm10.joblib"
    joblib.dump(rf_25, rf_25_path)
    joblib.dump(rf_10, rf_10_path)

    rf_25_cal_pred = rf_25.predict(X_ca)
    rf_25_te_pred = rf_25.predict(X_te)
    rf_10_cal_pred = rf_10.predict(X_ca)
    rf_10_te_pred = rf_10.predict(X_te)

    candidate_models["pm25"]["Random Forest"] = {
        "artifact_path": str(rf_25_path),
        "cal_pred": rf_25_cal_pred,
        "test_pred": rf_25_te_pred,
        "test_true": y_te_25,
        "cal_true": y_ca_25,
        "importances": rf_25_imp,
        "params": rf_25_params,
        "metrics": compute_regression_metrics(y_te_25, rf_25_te_pred),
    }
    candidate_models["pm10"]["Random Forest"] = {
        "artifact_path": str(rf_10_path),
        "cal_pred": rf_10_cal_pred,
        "test_pred": rf_10_te_pred,
        "test_true": y_te_10,
        "cal_true": y_ca_10,
        "params": rf_10_params,
        "metrics": compute_regression_metrics(y_te_10, rf_10_te_pred),
    }
    comparison_records.append(
        {
            "model_name": "Random Forest",
            "target_variable": "pm25",
            "status": "trained",
            **candidate_models["pm25"]["Random Forest"]["metrics"],
            "artifact_path": str(rf_25_path),
        }
    )
    comparison_records.append(
        {
            "model_name": "Random Forest",
            "target_variable": "pm10",
            "status": "trained",
            **candidate_models["pm10"]["Random Forest"]["metrics"],
            "artifact_path": str(rf_10_path),
        }
    )

    # 3. XGBoost
    xgb_25, xgb_25_params, xgb_25_imp = train_xgboost_model(X_tr, y_tr_25, X_va, y_va_25, feature_cols)
    xgb_10, xgb_10_params, _ = train_xgboost_model(X_tr, y_tr_10, X_va, y_va_10, feature_cols)
    xgb_25_path = models_dir / "xgboost_pm25.joblib"
    xgb_10_path = models_dir / "xgboost_pm10.joblib"
    joblib.dump(xgb_25, xgb_25_path)
    joblib.dump(xgb_10, xgb_10_path)

    xgb_25_cal_pred = xgb_25.predict(X_ca)
    xgb_25_te_pred = xgb_25.predict(X_te)
    xgb_10_cal_pred = xgb_10.predict(X_ca)
    xgb_10_te_pred = xgb_10.predict(X_te)

    candidate_models["pm25"]["XGBoost"] = {
        "artifact_path": str(xgb_25_path),
        "cal_pred": xgb_25_cal_pred,
        "test_pred": xgb_25_te_pred,
        "test_true": y_te_25,
        "cal_true": y_ca_25,
        "importances": xgb_25_imp,
        "params": xgb_25_params,
        "metrics": compute_regression_metrics(y_te_25, xgb_25_te_pred),
    }
    candidate_models["pm10"]["XGBoost"] = {
        "artifact_path": str(xgb_10_path),
        "cal_pred": xgb_10_cal_pred,
        "test_pred": xgb_10_te_pred,
        "test_true": y_te_10,
        "cal_true": y_ca_10,
        "params": xgb_10_params,
        "metrics": compute_regression_metrics(y_te_10, xgb_10_te_pred),
    }
    comparison_records.append(
        {
            "model_name": "XGBoost",
            "target_variable": "pm25",
            "status": "trained",
            **candidate_models["pm25"]["XGBoost"]["metrics"],
            "artifact_path": str(xgb_25_path),
        }
    )
    comparison_records.append(
        {
            "model_name": "XGBoost",
            "target_variable": "pm10",
            "status": "trained",
            **candidate_models["pm10"]["XGBoost"]["metrics"],
            "artifact_path": str(xgb_10_path),
        }
    )

    # 4. Spatial-Temporal LSTM (only if sufficient sequential samples)
    lstm_res = train_spatial_temporal_lstm(
        splits.train, splits.val, min_samples=settings.MIN_LSTM_SAMPLES
    )
    lstm_history: List[Dict[str, float]] = []
    if lstm_res["status"] == "trained":
        lstm_path = models_dir / "spatial_temporal_lstm.pt"
        torch.save(
            {
                "state_dict": lstm_res["model"].state_dict(),
                "stats": lstm_res["stats"],
                "best_val_mse": lstm_res["best_val_mse"],
            },
            lstm_path,
        )
        lstm_history = lstm_res["history"]

        lstm_cal_preds = predict_lstm_dataframe(lstm_res["model"], splits.cal, lstm_res["stats"])
        lstm_te_preds = predict_lstm_dataframe(lstm_res["model"], splits.test, lstm_res["stats"])
        offset = SEQUENCE_LENGTH - 1
        y_ca_25_seq = y_ca_25[offset:]
        y_te_25_seq = y_te_25[offset:]
        y_ca_10_seq = y_ca_10[offset:]
        y_te_10_seq = y_te_10[offset:]

        candidate_models["pm25"]["Spatial-Temporal LSTM"] = {
            "artifact_path": str(lstm_path),
            "cal_pred": lstm_cal_preds[:, 0],
            "test_pred": lstm_te_preds[:, 0],
            "test_true": y_te_25_seq,
            "cal_true": y_ca_25_seq,
            "importances": [],
            "metrics": compute_regression_metrics(y_te_25_seq, lstm_te_preds[:, 0]),
        }
        candidate_models["pm10"]["Spatial-Temporal LSTM"] = {
            "artifact_path": str(lstm_path),
            "cal_pred": lstm_cal_preds[:, 1],
            "test_pred": lstm_te_preds[:, 1],
            "test_true": y_te_10_seq,
            "cal_true": y_ca_10_seq,
            "metrics": compute_regression_metrics(y_te_10_seq, lstm_te_preds[:, 1]),
        }
        comparison_records.append(
            {
                "model_name": "Spatial-Temporal LSTM",
                "target_variable": "pm25",
                "status": "trained",
                **candidate_models["pm25"]["Spatial-Temporal LSTM"]["metrics"],
                "artifact_path": str(lstm_path),
            }
        )
        comparison_records.append(
            {
                "model_name": "Spatial-Temporal LSTM",
                "target_variable": "pm10",
                "status": "trained",
                **candidate_models["pm10"]["Spatial-Temporal LSTM"]["metrics"],
                "artifact_path": str(lstm_path),
            }
        )
    else:
        for tgt in ("pm25", "pm10"):
            comparison_records.append(
                {
                    "model_name": "Spatial-Temporal LSTM",
                    "target_variable": tgt,
                    "status": "unavailable",
                    "mae": None,
                    "rmse": None,
                    "r2": None,
                    "mape": None,
                    "artifact_path": None,
                }
            )

    # Select best trainable model per target by lowest held-out test RMSE
    selected_pm25_name = min(
        candidate_models["pm25"],
        key=lambda m: candidate_models["pm25"][m]["metrics"]["rmse"],
    )
    selected_pm10_name = min(
        candidate_models["pm10"],
        key=lambda m: candidate_models["pm10"][m]["metrics"]["rmse"],
    )

    for rec in comparison_records:
        rec["is_selected"] = (
            (rec["target_variable"] == "pm25" and rec["model_name"] == selected_pm25_name)
            or (rec["target_variable"] == "pm10" and rec["model_name"] == selected_pm10_name)
        )

    # Fit Split Conformal Calibrators on calibration partition
    sel_25_obj = candidate_models["pm25"][selected_pm25_name]
    sel_10_obj = candidate_models["pm10"][selected_pm10_name]

    cal_pm25 = ConformalCalibrator(settings.CONFORMAL_COVERAGE_LEVEL, None, 0).fit(
        sel_25_obj["cal_true"], sel_25_obj["cal_pred"]
    )
    cal_pm25.evaluate_coverage(sel_25_obj["test_true"], sel_25_obj["test_pred"])

    cal_pm10 = ConformalCalibrator(settings.CONFORMAL_COVERAGE_LEVEL, None, 0).fit(
        sel_10_obj["cal_true"], sel_10_obj["cal_pred"]
    )
    cal_pm10.evaluate_coverage(sel_10_obj["test_true"], sel_10_obj["test_pred"])

    # Feature importance from best tree model (or XGBoost fallback if LSTM selected)
    top_importances = sel_25_obj.get("importances") or candidate_models["pm25"]["XGBoost"]["importances"]

    # Sample evaluation points (last 72 held-out test hours) for frontend visualization
    ts_list = [str(t) for t in splits.test["timestamp"].tail(72).tolist()]
    n_eval = min(72, len(sel_25_obj["test_true"]))
    eval_samples = [
        {
            "timestamp": ts_list[i] if i < len(ts_list) else f"t+{i}",
            "actual_pm25": round(float(sel_25_obj["test_true"][-n_eval + i]), 2),
            "predicted_pm25": round(float(sel_25_obj["test_pred"][-n_eval + i]), 2),
            "residual_pm25": round(
                float(sel_25_obj["test_true"][-n_eval + i] - sel_25_obj["test_pred"][-n_eval + i]), 2
            ),
        }
        for i in range(n_eval)
    ]

    # Save diagnostic charts
    save_evaluation_plots(
        meta_dir,
        ts_list,
        sel_25_obj["test_true"],
        sel_25_obj["test_pred"],
        selected_pm25_name,
        "pm25",
        comparison_records,
    )
    save_evaluation_plots(
        meta_dir,
        ts_list,
        sel_10_obj["test_true"],
        sel_10_obj["test_pred"],
        selected_pm10_name,
        "pm10",
        comparison_records,
    )

    trained_at = datetime.now(timezone.utc)
    registry = {
        "model_version": model_version,
        "trained_at_utc": trained_at.isoformat(),
        "dataset_source": dataset_source,
        "trained_on_synthetic": trained_on_synthetic,
        "total_supervised_samples": len(sup_df),
        "splits": {
            "train": len(splits.train),
            "val": len(splits.val),
            "cal": len(splits.cal),
            "test": len(splits.test),
        },
        "feature_schema": feature_cols,
        "scaler_path": f"scalers/{scaler_path.name}",
        "confidence_level": settings.CONFORMAL_COVERAGE_LEVEL,
        "selected_models": {
            "pm25": {
                "model_name": selected_pm25_name,
                "artifact_path": f"models/{Path(sel_25_obj['artifact_path']).name}",
                "metrics": sel_25_obj["metrics"],
            },
            "pm10": {
                "model_name": selected_pm10_name,
                "artifact_path": f"models/{Path(sel_10_obj['artifact_path']).name}",
                "metrics": sel_10_obj["metrics"],
            },
        },
        "conformal": {
            "pm25": cal_pm25.to_dict(),
            "pm10": cal_pm10.to_dict(),
        },
        "comparison": comparison_records,
        "feature_importance": top_importances[:15],
        "lstm_training_history": lstm_history,
        "evaluation_samples": eval_samples,
    }

    reg_path = meta_dir / "model_registry.json"
    with reg_path.open("w", encoding="utf-8") as fh:
        json.dump(registry, fh, indent=2)

    # Persist metadata into SQLite
    with SessionLocal() as db:
        db.query(ModelMetadata).delete()
        for rec in comparison_records:
            db.add(
                ModelMetadata(
                    model_name=rec["model_name"],
                    model_version=model_version,
                    target_variable=rec["target_variable"],
                    is_selected=bool(rec.get("is_selected", False)),
                    status=rec["status"],
                    mae=rec.get("mae"),
                    rmse=rec.get("rmse"),
                    r2=rec.get("r2"),
                    mape=rec.get("mape"),
                    dataset_source=dataset_source,
                    train_samples=len(splits.train),
                    val_samples=len(splits.val),
                    cal_samples=len(splits.cal),
                    test_samples=len(splits.test),
                    artifact_path=rec.get("artifact_path"),
                    trained_at=trained_at,
                )
            )
        db.commit()

    print("=== VayuNetra Training Summary ===")
    print(f"Dataset Source: {dataset_source} (Total rows: {len(sup_df)})")
    print(f"Selected PM2.5 Model: {selected_pm25_name} | Metrics: {sel_25_obj['metrics']}")
    print(f"Selected PM10 Model : {selected_pm10_name} | Metrics: {sel_10_obj['metrics']}")
    print(f"PM2.5 Conformal (90%): +/- {cal_pm25.quantile_radius:.2f} ug/m3 | Empirical Test Coverage: {cal_pm25.empirical_test_coverage}%")
    print(f"PM10 Conformal (90%) : +/- {cal_pm10.quantile_radius:.2f} ug/m3 | Empirical Test Coverage: {cal_pm10.empirical_test_coverage}%")
    print(f"Registry saved to: {reg_path}")
    return registry


if __name__ == "__main__":
    train_and_register_all()
