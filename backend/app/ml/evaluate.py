"""Model evaluation metrics and diagnostic artifact generation."""

from pathlib import Path
from typing import Any, Dict, List, Optional

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score


def compute_regression_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> Dict[str, Optional[float]]:
    """Compute MAE, RMSE, R2, and mathematically valid MAPE."""
    mae = float(mean_absolute_error(y_true, y_pred))
    rmse = float(np.sqrt(mean_squared_error(y_true, y_pred)))
    r2 = float(r2_score(y_true, y_pred)) if len(y_true) > 1 else None

    # Compute MAPE only when all true observations are safely >= 1.0 ug/m3
    if np.all(y_true >= 1.0):
        mape = float(np.mean(np.abs((y_true - y_pred) / y_true)) * 100.0)
        mape = round(mape, 2)
    else:
        mape = None

    return {
        "mae": round(mae, 3),
        "rmse": round(rmse, 3),
        "r2": round(r2, 4) if r2 is not None else None,
        "mape": mape,
    }


def save_evaluation_plots(
    out_dir: Path,
    timestamps: List[str],
    y_true: np.ndarray,
    y_pred: np.ndarray,
    model_name: str,
    target_name: str,
    comparison_rows: List[Dict[str, Any]],
) -> None:
    """Save Actual vs Predicted, Residual plot, and Model Comparison chart."""
    out_dir.mkdir(parents=True, exist_ok=True)

    # 1. Actual vs Predicted (last 168 test hours)
    fig, ax = plt.subplots(figsize=(10, 4))
    n_plot = min(168, len(y_true))
    ax.plot(range(n_plot), y_true[-n_plot:], label="Actual", color="#0F2E24", linewidth=1.6)
    ax.plot(range(n_plot), y_pred[-n_plot:], label=f"Predicted ({model_name})", color="#0D9488", linestyle="--", linewidth=1.5)
    ax.set_title(f"{target_name.upper()} Actual vs Predicted ({model_name})")
    ax.set_xlabel("Held-out Test Hours")
    ax.set_ylabel("Concentration (µg/m³)")
    ax.legend()
    ax.grid(alpha=0.25)
    fig.tight_layout()
    fig.savefig(out_dir / f"{target_name}_actual_vs_predicted.png", dpi=140)
    plt.close(fig)

    # 2. Residual plot
    residuals = y_true - y_pred
    fig, ax = plt.subplots(figsize=(7, 4))
    ax.scatter(y_pred, residuals, alpha=0.4, s=14, color="#2563EB")
    ax.axhline(0.0, color="#DC2626", linestyle="--", linewidth=1.2)
    ax.set_title(f"{target_name.upper()} Test Residuals ({model_name})")
    ax.set_xlabel("Predicted (µg/m³)")
    ax.set_ylabel("Residual (Actual - Predicted)")
    ax.grid(alpha=0.25)
    fig.tight_layout()
    fig.savefig(out_dir / f"{target_name}_residuals.png", dpi=140)
    plt.close(fig)

    # 3. Model comparison bar chart
    valid_rows = [r for r in comparison_rows if r.get("target_variable") == target_name and r.get("rmse") is not None]
    if valid_rows:
        fig, ax = plt.subplots(figsize=(7, 4))
        names = [r["model_name"] for r in valid_rows]
        rmses = [r["rmse"] for r in valid_rows]
        colors = ["#14B8A6" if r.get("is_selected") else "#64748B" for r in valid_rows]
        ax.bar(names, rmses, color=colors)
        ax.set_title(f"Model RMSE Comparison ({target_name.upper()})")
        ax.set_ylabel("RMSE (µg/m³)")
        ax.grid(axis="y", alpha=0.25)
        fig.tight_layout()
        fig.savefig(out_dir / f"{target_name}_model_comparison.png", dpi=140)
        plt.close(fig)
