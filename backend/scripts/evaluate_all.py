"""Inspect and print saved model evaluation summary from model_registry.json."""

import json
from pathlib import Path
import sys

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from app.config import ARTIFACTS_DIR  # noqa: E402


def main() -> None:
    reg_path = ARTIFACTS_DIR / "metadata" / "model_registry.json"
    if not reg_path.exists():
        print("No model registry found. Run 'python scripts/train_all.py' first.")
        sys.exit(1)

    with reg_path.open("r", encoding="utf-8") as fh:
        reg = json.load(fh)

    print(f"Model Version: {reg['model_version']} | Source: {reg['dataset_source']}")
    for row in reg["comparison"]:
        print(
            f"[{row['target_variable'].upper()}] {row['model_name']:22s} | "
            f"status={row['status']:11s} | MAE={row['mae']} | RMSE={row['rmse']} | "
            f"R2={row['r2']} | selected={row.get('is_selected')}"
        )


if __name__ == "__main__":
    main()
