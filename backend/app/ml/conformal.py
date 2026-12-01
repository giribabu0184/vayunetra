"""Split conformal prediction intervals for non-negative pollutant concentrations."""

from dataclasses import dataclass
from typing import Any, Dict, Optional

import numpy as np

MIN_CALIBRATION_SAMPLES = 30


@dataclass
class ConformalCalibrator:
    """Distribution-free split conformal predictor."""

    coverage_level: float
    quantile_radius: Optional[float]
    n_calibration: int
    empirical_test_coverage: Optional[float] = None
    calibrated: bool = False

    def fit(self, y_cal_true: np.ndarray, y_cal_pred: np.ndarray) -> "ConformalCalibrator":
        """Compute finite-sample conformal quantile from held-out calibration residuals."""
        n = len(y_cal_true)
        self.n_calibration = int(n)
        if n < MIN_CALIBRATION_SAMPLES:
            self.quantile_radius = None
            self.calibrated = False
            return self

        residuals = np.abs(y_cal_true - y_cal_pred)
        alpha = 1.0 - self.coverage_level
        q_level = min(1.0, ((n + 1) * (1.0 - alpha)) / n)
        self.quantile_radius = float(np.quantile(residuals, q_level, method="higher"))
        self.calibrated = True
        return self

    def predict_interval(self, point_pred: float) -> Dict[str, Optional[float]]:
        """Return [lower, point, upper] clamped cleanly to non-negative concentrations."""
        pt = max(0.0, float(point_pred))
        if not self.calibrated or self.quantile_radius is None:
            return {
                "point_estimate": round(pt, 2),
                "lower_bound": None,
                "upper_bound": None,
                "interval_width": None,
            }
        lower = max(0.0, pt - self.quantile_radius)
        upper = max(lower, pt + self.quantile_radius)
        return {
            "point_estimate": round(pt, 2),
            "lower_bound": round(lower, 2),
            "upper_bound": round(upper, 2),
            "interval_width": round(upper - lower, 2),
        }

    def evaluate_coverage(self, y_test_true: np.ndarray, y_test_pred: np.ndarray) -> Optional[float]:
        """Compute empirical coverage rate on the held-out test set."""
        if not self.calibrated or self.quantile_radius is None or len(y_test_true) == 0:
            return None
        lowers = np.maximum(0.0, y_test_pred - self.quantile_radius)
        uppers = y_test_pred + self.quantile_radius
        covered = (y_test_true >= lowers) & (y_test_true <= uppers)
        self.empirical_test_coverage = round(float(np.mean(covered) * 100.0), 2)
        return self.empirical_test_coverage

    def to_dict(self) -> Dict[str, Any]:
        return {
            "coverage_level": self.coverage_level,
            "quantile_radius": round(self.quantile_radius, 4) if self.quantile_radius is not None else None,
            "n_calibration": self.n_calibration,
            "empirical_test_coverage_pct": self.empirical_test_coverage,
            "calibrated": self.calibrated,
        }

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "ConformalCalibrator":
        return cls(
            coverage_level=float(data.get("coverage_level", 0.90)),
            quantile_radius=data.get("quantile_radius"),
            n_calibration=int(data.get("n_calibration", 0)),
            empirical_test_coverage=data.get("empirical_test_coverage_pct"),
            calibrated=bool(data.get("calibrated", False)),
        )
