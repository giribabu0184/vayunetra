# VayuNetra System Architecture

## Overview

VayuNetra bridges environmental monitoring gaps for semi-urban and rural regions (default: **Gudlavalleru Centre, Andhra Pradesh, India**, 16.35°N, 81.05°E) by combining real meteorological feeds, regional air-quality station discovery, machine learning forecasting, split conformal uncertainty quantification, CPCB Indian AQI computation, preventive respiratory guidance (PneCare), OSRM route analysis, and low-cost sensor validation.

## High-Level Architecture

```mermaid
flowchart LR
    subgraph External["External Services"]
        OpenAQ["OpenAQ v3 API"]
        OpenMeteo["Open-Meteo Weather API"]
        NASAPower["NASA POWER API"]
        OSRM["OSRM Road Routing"]
    end

    subgraph Backend["FastAPI Backend (Python 3.11)"]
        Fusion["Data Fusion & Provenance Layer (REAL / MIXED / SYNTHETIC)"]
        ML["ML Inference Engine (RF / XGBoost / Spatial-Temporal LSTM)"]
        Conformal["Split Conformal Calibrator (90% CI)"]
        AQI["CPCB Indian AQI Engine"]
        PneCare["PneCare Alert Engine"]
        RouteCost["Route Exposure Ranker"]
        SensorVal["Sensor Ingestion & Matched Validation"]
        DB[(SQLite Database)]
    end

    subgraph Frontend["React + TypeScript + Tailwind UI"]
        Dash["8 Interactive Pages + Recharts + React Leaflet"]
    end

    External --> Fusion
    External --> RouteCost
    Fusion --> ML --> Conformal --> AQI
    AQI --> PneCare
    Fusion <--> DB
    SensorVal <--> DB
    Backend <-->|Axios REST / JSON| Frontend
```
