# VayuNetra
### AI-Powered Location-Aware Air Quality Prediction, Preventive Respiratory Health Alerts & Low-Exposure Route Guidance

**Primary Target Location:** Gudlavalleru Centre, Gudlavalleru, Andhra Pradesh, India (`16.35°N, 81.05°E`)

---

## 1. Problem Statement & Objectives
Rural and semi-urban settlements such as Gudlavalleru frequently lack direct regulatory continuous ambient air-quality monitoring stations (CAAQMS). VayuNetra addresses this monitoring gap by integrating regional station discovery, gridded meteorological APIs, spatial-temporal machine learning, distribution-free conformal uncertainty quantification, CPCB Indian AQI computation, preventive respiratory alerts (**PneCare**), OSRM route analysis, and low-cost sensor validation—while transparently distinguishing **REAL**, **MIXED**, and **SYNTHETIC** data.

## 2. System Architecture

```mermaid
flowchart TB
    User["User / Browser (React + TypeScript + Leaflet + Recharts)"]
    API["FastAPI Backend (Uvicorn + Pydantic + SQLAlchemy)"]
    DB[(SQLite Database)]
    ML["ML Pipeline: Persistence, Random Forest, XGBoost, Spatial-Temporal LSTM"]
    Conf["Split Conformal Predictor (90% CI)"]
    AQI["CPCB Indian AQI Calculator"]
    Ext["External APIs: Open-Meteo, NASA POWER, OpenAQ v3, OSRM"]
    Sensor["Low-Cost Hardware Node (ESP32 + PMS5003)"]

    User <-->|Axios REST| API
    API <--> DB
    API --> Ext
    API --> ML --> Conf --> AQI
    Sensor -->|POST /api/sensors/ingest| API
```

For deeper documentation, see:
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- [`docs/DATA_SOURCES.md`](docs/DATA_SOURCES.md)
- [`docs/ML_METHODOLOGY.md`](docs/ML_METHODOLOGY.md)
- [`docs/API_DOCUMENTATION.md`](docs/API_DOCUMENTATION.md)
- [`docs/SENSOR_SETUP.md`](docs/SENSOR_SETUP.md)
- [`docs/USER_GUIDE.md`](docs/USER_GUIDE.md)

## 3. Technology Stack
- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Recharts, React Leaflet + OpenStreetMap, Lucide React, Axios
- **Backend:** Python 3.11+, FastAPI, Uvicorn, Pydantic v2, SQLAlchemy 2, SQLite, HTTPX
- **ML & Conformal:** Scikit-learn (Random Forest), XGBoost, PyTorch (Spatial-Temporal Fusion LSTM), NumPy, Pandas, SciPy, Joblib
- **Geospatial & Weather:** OpenAQ v3, Open-Meteo, NASA POWER, OSRM
- **Testing:** Pytest, FastAPI TestClient / HTTPX, TypeScript + Vite build verification

## 4. Folder Structure
```text
vayunethra/
├── backend/
│   ├── app/
│   │   ├── api/            # FastAPI routers (health, air_quality, predictions, pnecare, routes, sensors, dashboard)
│   │   ├── ml/             # Preprocessing, spatial/temporal features, RF, XGBoost, LSTM, conformal, inference
│   │   ├── services/       # Weather, OpenAQ, data fusion, CPCB AQI, PneCare, OSRM routing, sensor validation
│   │   └── utils/          # Logging and coordinate/unit validators
│   ├── artifacts/          # Saved models (.joblib, .pt), scalers, evaluation charts & model_registry.json
│   ├── data/               # raw/, processed/, synthetic/, external/
│   ├── scripts/            # collect_data.py, generate_synthetic_data.py, preprocess_data.py, train_all.py, evaluate_all.py
│   ├── tests/              # Pytest unit, ML, and API integration tests
│   └── requirements.txt
├── frontend/
│   ├── src/                # components/, pages/ (8 pages), layouts/, hooks/, services/, types/, utils/
│   └── package.json
├── sensor/                 # sensor_schema.json, example_sensor_payload.json, README.md
├── docs/                   # Architecture, Data Sources, ML Methodology, API, Sensor Setup, User Guide
├── start_backend.bat
├── start_frontend.bat
└── start_project.bat
```

## 5. Installation & First Run

### Windows (Automated Launchers)
1. Copy environment templates if customizing keys:
   - `copy backend\.env.example backend\.env` (optionally set `OPENAQ_API_KEY`)
   - `copy frontend\.env.example frontend\.env`
2. Run **`start_project.bat`** (or start `start_backend.bat` and `start_frontend.bat` separately).

### Manual Setup (Windows / Linux / macOS)

#### Backend
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
python scripts/train_all.py
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

#### Frontend
```bash
cd frontend
npm install
npm run dev
```

## 6. Testing
```bash
# Backend + ML + Integration Tests
cd backend
python -m pytest -v

# Frontend Typecheck & Production Build
cd frontend
npm run build
```

## 7. Limitations & Scientific Integrity
- **Synthetic Development Training:** Because dense historical ground monitoring is unavailable in Gudlavalleru Centre, initial models are trained on an explicitly labelled 6,000-hour synthetic dataset (`SYNTHETIC`) and do not establish real-world local predictive accuracy until paired with co-located measurements.
- **OpenAQ API Key:** Live OpenAQ v3 station discovery requires setting `OPENAQ_API_KEY` in `backend/.env`.
- **Coarse Meteorology & Routing Coverage:** Open-Meteo and NASA POWER are gridded regional outputs, not street-level weather sensors. Low-exposure route scores use regional estimates when local multi-station coverage is unavailable.
- **PneCare Disclaimer:** PneCare provides preventive environmental awareness only and is not a medical diagnosis or treatment tool.

## 8. Future Enhancements
- Co-located field deployment of an ESP32 + PMS5003 node in Gudlavalleru for real-world seasonal calibration.
- Multi-horizon (3h, 6h, 24h) recursive/direct conformal forecasting.
- Ingestion of official CPCB continuous monitoring feeds where public APIs permit.
