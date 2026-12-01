"""PyTorch Spatial-Temporal Feature Fusion LSTM for next-hour PM2.5 and PM10 forecasting."""

from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import torch
import torch.nn as nn
from torch.utils.data import DataLoader, TensorDataset

from app.ml.spatial_features import SPATIAL_FEATURE_COLUMNS

SEQUENCE_LENGTH = 24

TEMPORAL_SEQ_COLUMNS: List[str] = [
    "pm25_current",
    "pm10_current",
    "temperature_c",
    "humidity_pct",
    "wind_speed_ms",
    "wind_direction_sin",
    "wind_direction_cos",
    "pressure_hpa",
    "precipitation_mm",
    "solar_radiation_wm2",
    "hour_sin",
    "hour_cos",
]


class SpatialTemporalFusionLSTM(nn.Module):
    """Dual-branch Spatial Encoder + Temporal LSTM Encoder with fusion regression head."""

    def __init__(self, seq_input_dim: int, spatial_input_dim: int, hidden_dim: int = 64) -> None:
        super().__init__()
        self.temporal_encoder = nn.LSTM(
            input_size=seq_input_dim,
            hidden_size=hidden_dim,
            num_layers=2,
            batch_first=True,
            dropout=0.15,
        )
        self.spatial_encoder = nn.Sequential(
            nn.Linear(spatial_input_dim, 24),
            nn.ReLU(),
            nn.Linear(24, 16),
            nn.ReLU(),
        )
        self.fusion_head = nn.Sequential(
            nn.Linear(hidden_dim + 16, 32),
            nn.ReLU(),
            nn.Linear(32, 2),  # normalized [pm25_next_1h, pm10_next_1h]
        )

    def forward(self, x_seq: torch.Tensor, x_spatial: torch.Tensor) -> torch.Tensor:
        lstm_out, _ = self.temporal_encoder(x_seq)
        temporal_repr = lstm_out[:, -1, :]
        spatial_repr = self.spatial_encoder(x_spatial)
        fused = torch.cat([temporal_repr, spatial_repr], dim=1)
        return self.fusion_head(fused)


def build_sequences(
    df_part,
    seq_mean: Optional[np.ndarray] = None,
    seq_std: Optional[np.ndarray] = None,
    spat_mean: Optional[np.ndarray] = None,
    spat_std: Optional[np.ndarray] = None,
    y_mean: Optional[np.ndarray] = None,
    y_std: Optional[np.ndarray] = None,
    seq_len: int = SEQUENCE_LENGTH,
) -> Tuple[np.ndarray, np.ndarray, np.ndarray, Dict[str, np.ndarray]]:
    """Build sliding sequences for LSTM with train-only standardization."""
    seq_raw = df_part[TEMPORAL_SEQ_COLUMNS].to_numpy(dtype=np.float32)
    spat_raw = df_part[SPATIAL_FEATURE_COLUMNS].to_numpy(dtype=np.float32)
    y_raw = df_part[["target_pm25_next_1h", "target_pm10_next_1h"]].to_numpy(dtype=np.float32)

    if seq_mean is None or seq_std is None:
        seq_mean = seq_raw.mean(axis=0)
        seq_std = np.where(seq_raw.std(axis=0) < 1e-6, 1.0, seq_raw.std(axis=0))
    if spat_mean is None or spat_std is None:
        spat_mean = spat_raw.mean(axis=0)
        spat_std = np.where(spat_raw.std(axis=0) < 1e-6, 1.0, spat_raw.std(axis=0))
    if y_mean is None or y_std is None:
        y_mean = y_raw.mean(axis=0)
        y_std = np.where(y_raw.std(axis=0) < 1e-6, 1.0, y_raw.std(axis=0))

    seq_norm = (seq_raw - seq_mean) / seq_std
    spat_norm = (spat_raw - spat_mean) / spat_std
    y_norm = (y_raw - y_mean) / y_std

    x_seq_list, x_spat_list, y_list = [], [], []
    for i in range(seq_len - 1, len(df_part)):
        x_seq_list.append(seq_norm[i - seq_len + 1 : i + 1])
        x_spat_list.append(spat_norm[i])
        y_list.append(y_norm[i])

    stats = {
        "seq_mean": seq_mean,
        "seq_std": seq_std,
        "spat_mean": spat_mean,
        "spat_std": spat_std,
        "y_mean": y_mean,
        "y_std": y_std,
    }
    return (
        np.array(x_seq_list, dtype=np.float32),
        np.array(x_spat_list, dtype=np.float32),
        np.array(y_list, dtype=np.float32),
        stats,
    )


def train_spatial_temporal_lstm(
    train_df,
    val_df,
    min_samples: int = 1000,
    epochs: int = 35,
    batch_size: int = 64,
    lr: float = 2e-3,
    seed: int = 42,
) -> Dict[str, Any]:
    """Train Spatial-Temporal Fusion LSTM when sufficient sequential data exists."""
    if len(train_df) < min_samples or len(val_df) < SEQUENCE_LENGTH + 10:
        return {
            "status": "unavailable",
            "reason": f"Insufficient sequential training samples ({len(train_df)} < {min_samples}).",
            "model": None,
            "stats": None,
        }

    torch.manual_seed(seed)
    np.random.seed(seed)

    x_seq_tr, x_sp_tr, y_tr, stats = build_sequences(train_df)
    x_seq_va, x_sp_va, y_va, _ = build_sequences(
        val_df,
        seq_mean=stats["seq_mean"],
        seq_std=stats["seq_std"],
        spat_mean=stats["spat_mean"],
        spat_std=stats["spat_std"],
        y_mean=stats["y_mean"],
        y_std=stats["y_std"],
    )

    train_loader = DataLoader(
        TensorDataset(torch.from_numpy(x_seq_tr), torch.from_numpy(x_sp_tr), torch.from_numpy(y_tr)),
        batch_size=batch_size,
        shuffle=False,
    )

    model = SpatialTemporalFusionLSTM(
        seq_input_dim=len(TEMPORAL_SEQ_COLUMNS),
        spatial_input_dim=len(SPATIAL_FEATURE_COLUMNS),
    )
    optimizer = torch.optim.Adam(model.parameters(), lr=lr, weight_decay=1e-4)
    loss_fn = nn.MSELoss()

    best_val_loss = float("inf")
    best_state = None
    history: List[Dict[str, float]] = []

    vx_seq = torch.from_numpy(x_seq_va)
    vx_sp = torch.from_numpy(x_sp_va)
    vy = torch.from_numpy(y_va)

    for epoch in range(1, epochs + 1):
        model.train()
        tr_losses = []
        for bx_seq, bx_sp, by in train_loader:
            optimizer.zero_grad()
            pred = model(bx_seq, bx_sp)
            loss = loss_fn(pred, by)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 2.0)
            optimizer.step()
            tr_losses.append(float(loss.item()))

        model.eval()
        with torch.no_grad():
            vpred = model(vx_seq, vx_sp)
            vloss = float(loss_fn(vpred, vy).item())

        history.append({"epoch": epoch, "train_mse": round(float(np.mean(tr_losses)), 4), "val_mse": round(vloss, 4)})
        if vloss < best_val_loss:
            best_val_loss = vloss
            best_state = {k: v.cpu().clone() for k, v in model.state_dict().items()}

    if best_state is not None:
        model.load_state_dict(best_state)

    return {
        "status": "trained",
        "model": model,
        "stats": stats,
        "history": history,
        "best_val_mse": round(best_val_loss, 4),
    }


def predict_lstm_dataframe(model: SpatialTemporalFusionLSTM, df_part, stats: Dict[str, np.ndarray]) -> np.ndarray:
    """Run batch inference and inverse-transform normalized predictions back to µg/m³."""
    x_seq, x_sp, _, _ = build_sequences(
        df_part,
        seq_mean=stats["seq_mean"],
        seq_std=stats["seq_std"],
        spat_mean=stats["spat_mean"],
        spat_std=stats["spat_std"],
        y_mean=stats["y_mean"],
        y_std=stats["y_std"],
    )
    model.eval()
    with torch.no_grad():
        preds_norm = model(torch.from_numpy(x_seq), torch.from_numpy(x_sp)).numpy()
    preds = preds_norm * stats["y_std"] + stats["y_mean"]
    return np.maximum(0.0, preds)
