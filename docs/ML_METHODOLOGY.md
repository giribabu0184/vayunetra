# Machine Learning, Conformal Prediction & CPCB AQI Methodology

## Preprocessing & Leakage Prevention
- Uniform 1-hour UTC resampling with physical outlier bounds (`OUTLIER_BOUNDS`).
- Causal forward-fill only (`ffill(limit=6)`); no future values used in lag, rolling, or imputation steps.
- Strict chronological splits (never randomly shuffled): **60% Train / 15% Validation / 12.5% Calibration / 12.5% Test**.
- Feature scalers (`StandardScaler`) and sequence normalization statistics fitted exclusively on the training partition.

## Models Compared
1. **Persistence Baseline**: $\hat{y}_{t+1} = y_t$.
2. **Random Forest (`RandomForestRegressor`)**: Tuned over validation RMSE.
3. **XGBoost (`XGBRegressor`)**: Bounded grid search with early stopping on validation RMSE.
4. **Spatial-Temporal Fusion LSTM (PyTorch)**:
   - *Temporal Encoder*: 2-layer LSTM over 24-hour pollutant & meteorological windows.
   - *Spatial Encoder*: MLP over station coordinates, Haversine distance, IDW estimates, and observation age.
   - *Fusion Head*: Concatenates spatial and temporal embeddings to jointly predict next-hour PM2.5 and PM10.
   - Guarded by `MIN_LSTM_SAMPLES = 1000` so LSTM is marked `unavailable` if sequential training data is insufficient.

## Split Conformal Prediction
- Calibration residuals $r_i = |y_i - \hat{y}_i|$ computed on the separate calibration partition.
- Finite-sample quantile $q_{1-\alpha}$ produces distribution-free prediction intervals $[\max(0, \hat{y} - q), \hat{y} + q]$ (default 90% coverage).

## Indian National AQI (CPCB)
- Implements CPCB linear sub-index interpolation across PM2.5, PM10, NO2, SO2, CO, O3, NH3, and Pb.
- Explicitly distinguishes **Estimated / Partial AQI** (when fewer than 3 pollutants are available) from official multi-pollutant CPCB AQI.
