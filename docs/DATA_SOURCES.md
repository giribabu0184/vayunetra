# Data Sources & Provenance Modes

## External Connectors

1. **OpenAQ v3 (`https://api.openaq.org/v3`)**:
   - Used for discovering active air-quality monitoring stations around target coordinates using expanding bounding boxes (25 km → 50 km → 100 km → 200 km) and computing Haversine distances.
   - Requires `OPENAQ_API_KEY` in `backend/.env`.
2. **Open-Meteo (`https://api.open-meteo.com/v1`)**:
   - Provides hourly temperature (`temperature_2m`), relative humidity (`relative_humidity_2m`), wind speed/direction (`wind_speed_10m`, `wind_direction_10m`), surface pressure (`surface_pressure`), precipitation, shortwave radiation, and cloud cover.
   - Gridded meteorological output (~9–11 km resolution); not a street-level weather sensor.
3. **NASA POWER (`https://power.larc.nasa.gov/api/temporal/hourly/point`)**:
   - Provides coarse-resolution historical meteorological series (`T2M`, `RH2M`, `WS10M`, `WD10M`, `PS`, `PRECTOTCORR`, `ALLSKY_SFC_SW_DWN`).
4. **OSRM (`https://router.project-osrm.org`)**:
   - Provides OpenStreetMap road-network route geometries and travel durations for driving, cycling, and walking alternatives.

## Explicit Data Modes

- **REAL**: Live external air quality and live weather observations retrieved successfully.
- **MIXED**: Real meteorological data combined with regional/sensor observations or clearly flagged fallback records.
- **SYNTHETIC**: Artificially generated development dataset (`backend/data/synthetic/gudlavalleru_synthetic_aq.csv`). Never presented as live sensor ground truth.
