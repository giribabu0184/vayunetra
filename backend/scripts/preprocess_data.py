"""Preprocess raw or synthetic environmental data and persist feature-engineered dataset."""

from pathlib import Path
import sys

import pandas as pd

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from app.config import DATA_DIR  # noqa: E402
from app.ml.feature_engineering import build_supervised_dataset  # noqa: E402
from scripts.generate_synthetic_data import generate_synthetic_dataset  # noqa: E402


def run_preprocessing() -> tuple[pd.DataFrame, list[str], str]:
    """Load real dataset if sufficient (>= 500 rows), else generate labelled synthetic dataset."""
    real_path = DATA_DIR / "raw" / "real_aq_weather_merged.csv"
    if real_path.exists():
        raw_df = pd.read_csv(real_path, parse_dates=["timestamp"])
        if len(raw_df) >= 500:
            dataset_source = "REAL"
        else:
            synth_path = generate_synthetic_dataset()
            raw_df = pd.read_csv(synth_path, parse_dates=["timestamp"])
            dataset_source = "SYNTHETIC"
    else:
        synth_path = generate_synthetic_dataset()
        raw_df = pd.read_csv(synth_path, parse_dates=["timestamp"])
        dataset_source = "SYNTHETIC"

    sup_df, feature_cols = build_supervised_dataset(raw_df, for_inference=False)
    proc_dir = DATA_DIR / "processed"
    proc_dir.mkdir(parents=True, exist_ok=True)
    sup_df.to_csv(proc_dir / "supervised_dataset.csv", index=False)
    return sup_df, feature_cols, dataset_source


if __name__ == "__main__":
    df, cols, src = run_preprocessing()
    print(f"Preprocessed {len(df)} supervised rows ({len(cols)} features) from {src} source.")
