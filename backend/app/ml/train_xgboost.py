"""XGBoost regressor training with bounded hyperparameter search on time-ordered split."""

from typing import Any, Dict, List, Tuple

import numpy as np
from xgboost import XGBRegressor


def train_xgboost_model(
    X_train: np.ndarray,
    y_train: np.ndarray,
    X_val: np.ndarray,
    y_val: np.ndarray,
    feature_names: List[str],
    random_state: int = 42,
) -> Tuple[XGBRegressor, Dict[str, Any], List[Dict[str, Any]]]:
    """Train XGBRegressor and select parameters using validation RMSE with early stopping."""
    param_grid = [
        {"n_estimators": 300, "max_depth": 4, "learning_rate": 0.05, "subsample": 0.85, "colsample_bytree": 0.85},
        {"n_estimators": 350, "max_depth": 6, "learning_rate": 0.04, "subsample": 0.90, "colsample_bytree": 0.80},
        {"n_estimators": 250, "max_depth": 5, "learning_rate": 0.06, "subsample": 0.80, "colsample_bytree": 0.90},
    ]

    best_model = None
    best_params: Dict[str, Any] = {}
    best_val_rmse = float("inf")

    for params in param_grid:
        model = XGBRegressor(
            n_estimators=params["n_estimators"],
            max_depth=params["max_depth"],
            learning_rate=params["learning_rate"],
            subsample=params["subsample"],
            colsample_bytree=params["colsample_bytree"],
            objective="reg:squarederror",
            early_stopping_rounds=25,
            eval_metric="rmse",
            random_state=random_state,
            n_jobs=4,
        )
        model.fit(X_train, y_train, eval_set=[(X_val, y_val)], verbose=False)
        val_pred = model.predict(X_val)
        val_rmse = float(np.sqrt(np.mean((y_val - val_pred) ** 2)))
        if val_rmse < best_val_rmse:
            best_val_rmse = val_rmse
            best_model = model
            best_params = params

    assert best_model is not None
    importances = sorted(
        [
            {"feature": name, "importance": round(float(imp), 5)}
            for name, imp in zip(feature_names, best_model.feature_importances_)
        ],
        key=lambda x: x["importance"],
        reverse=True,
    )
    return best_model, best_params, importances
