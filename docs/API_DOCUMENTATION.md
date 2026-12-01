# VayuNetra REST API Documentation

Interactive OpenAPI/Swagger documentation is available at `http://localhost:8000/docs` when the backend is running.

## Endpoints

### Health & System
- `GET /api/health` — Database status, ML readiness, active data mode, and external API configuration status.
- `GET /api/dashboard/summary` — Aggregated current air quality, meteorology, next-hour prediction, history, and PneCare summary.

### Air Quality
- `GET /api/air-quality/current?lat=16.35&lon=81.05&mode=auto` — Current air quality, CPCB AQI breakdown, weather snapshot, and discovered nearby stations.
- `GET /api/air-quality/history?hours=72&mode=auto` — Synchronized hourly pollutant and meteorological series.
- `GET /api/air-quality/stations?lat=16.35&lon=81.05` — OpenAQ v3 station lookup with expanding Haversine radius.

### Predictions & Models
- `GET /api/predictions/next-hour?lat=16.35&lon=81.05&mode=auto` — Next-hour PM2.5 and PM10 point estimates + 90% split conformal intervals.
- `GET /api/predictions/history?limit=48` — Stored prediction history.
- `GET /api/predictions/model-performance` — Comparison metrics (MAE, RMSE, R², MAPE), feature importance, and conformal calibration metadata.
- `GET /api/model/status` — Current model artifact readiness and registry metadata.
- `POST /api/model/retrain` — Re-run preprocessing, training, evaluation, and conformal calibration.

### PneCare
- `GET /api/pnecare/settings` — Retrieve stored respiratory sensitivity and threshold preferences.
- `POST /api/pnecare/settings` — Update sensitivity profile and thresholds.
- `GET /api/pnecare/alerts` — Evaluate current and predicted pollution against thresholds with deduplication.
- `POST /api/pnecare/alerts/test` — Create an explicitly labelled test notification.

### Smart Routes
- `GET /api/routes/status` — Check OSRM routing service availability.
- `POST /api/routes/alternatives` — Compute fastest, lowest-exposure, and balanced OSRM road alternatives.

### Low-Cost Sensors & Validation
- `POST /api/sensors/ingest` — Validate and store sensor JSON telemetry (`sensor/sensor_schema.json`).
- `GET /api/sensors/latest` — Registered sensor nodes and latest observations.
- `GET /api/sensors/history` — Chronological sensor observations.
- `GET /api/sensors/validation?tolerance_minutes=35` — Timestamp-matched MAE, RMSE, and conformal coverage metrics.
- `GET /api/sensors/validation/csv?tolerance_minutes=35` — Downloadable CSV validation report.
