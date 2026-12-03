"""Pydantic request and response schemas for VayuNetra APIs."""

from datetime import datetime
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator


DataMode = Literal["REAL", "MIXED", "SYNTHETIC"]


class HealthResponse(BaseModel):
    status: str
    app_name: str
    timestamp_utc: datetime
    database_connected: bool
    models_ready: bool
    active_data_mode: str
    external_services: Dict[str, Any]


class AQIBreakdown(BaseModel):
    estimated_aqi: Optional[int]
    category: str
    color: str
    is_partial_estimate: bool
    driving_pollutant: Optional[str]
    sub_indices: Dict[str, int]
    available_pollutants: List[str]
    missing_pollutants: List[str]
    methodology_note: str
    plain_language_summary: Optional[str] = None


class StationInfo(BaseModel):
    station_id: str
    name: str
    source: str
    latitude: float
    longitude: float
    distance_km: float
    last_observed_at: Optional[datetime] = None
    pm25: Optional[float] = None
    pm10: Optional[float] = None
    quality_status: str = "valid"


class WeatherSnapshot(BaseModel):
    timestamp: datetime
    temperature_c: Optional[float] = None
    humidity_pct: Optional[float] = None
    wind_speed_ms: Optional[float] = None
    wind_direction_deg: Optional[float] = None
    pressure_hpa: Optional[float] = None
    precipitation_mm: Optional[float] = None
    solar_radiation_wm2: Optional[float] = None
    cloud_cover_pct: Optional[float] = None
    source: str
    resolution_note: str
    quality_status: str
    retrieved_at: datetime


class CurrentAirQualityResponse(BaseModel):
    location_name: str
    latitude: float
    longitude: float
    data_mode: DataMode
    is_direct_local_station: bool
    monitoring_gap_notice: str
    last_updated_utc: datetime
    pm25: Optional[float] = None
    pm10: Optional[float] = None
    no2: Optional[float] = None
    so2: Optional[float] = None
    co: Optional[float] = None
    o3: Optional[float] = None
    aqi: AQIBreakdown
    weather: Optional[WeatherSnapshot] = None
    nearest_stations: List[StationInfo]
    search_radius_km: float
    api_errors: List[str] = Field(default_factory=list)


class AirQualityHistoryPoint(BaseModel):
    timestamp: datetime
    pm25: Optional[float] = None
    pm10: Optional[float] = None
    temperature_c: Optional[float] = None
    humidity_pct: Optional[float] = None
    wind_speed_ms: Optional[float] = None
    data_mode: str
    source: str


class AirQualityHistoryResponse(BaseModel):
    latitude: float
    longitude: float
    data_mode: DataMode
    count: int
    points: List[AirQualityHistoryPoint]


class PredictionInterval(BaseModel):
    point_estimate: float
    lower_bound: Optional[float] = None
    upper_bound: Optional[float] = None
    interval_width: Optional[float] = None
    unit: str = "µg/m³"


class NextHourPredictionResponse(BaseModel):
    model_config = ConfigDict(protected_namespaces=())
    status: Literal["ready", "model_not_ready", "insufficient_data"]
    message: Optional[str] = None
    target_latitude: float
    target_longitude: float
    issued_at_utc: datetime
    target_timestamp_utc: datetime
    horizon_hours: int = 1
    model_name: Optional[str] = None
    model_version: Optional[str] = None
    data_mode: DataMode
    trained_on_synthetic: bool
    synthetic_warning: Optional[str] = None
    confidence_level: float
    conformal_calibrated: bool
    calibration_note: str
    pm25: Optional[PredictionInterval] = None
    pm10: Optional[PredictionInterval] = None
    estimated_aqi: Optional[AQIBreakdown] = None


class PredictionHistoryPoint(BaseModel):
    model_config = ConfigDict(protected_namespaces=())
    target_timestamp: datetime
    issued_at: datetime
    pm25_point: float
    pm25_lower: Optional[float] = None
    pm25_upper: Optional[float] = None
    pm10_point: float
    pm10_lower: Optional[float] = None
    pm10_upper: Optional[float] = None
    estimated_aqi: Optional[int] = None
    model_name: str
    data_mode: str


class ModelPerformanceItem(BaseModel):
    model_config = ConfigDict(protected_namespaces=())
    model_name: str
    model_version: str
    target_variable: str
    is_selected: bool
    status: str
    mae: Optional[float] = None
    rmse: Optional[float] = None
    r2: Optional[float] = None
    mape: Optional[float] = None
    dataset_source: str
    train_samples: int
    val_samples: int
    cal_samples: int
    test_samples: int
    trained_at: datetime


class ModelPerformanceResponse(BaseModel):
    models_ready: bool
    selected_model_pm25: Optional[str] = None
    selected_model_pm10: Optional[str] = None
    trained_on_synthetic: bool
    synthetic_warning: Optional[str] = None
    models: List[ModelPerformanceItem]
    feature_importance: List[Dict[str, Any]] = Field(default_factory=list)
    evaluation_samples: List[Dict[str, Any]] = Field(default_factory=list)
    conformal_summary: Dict[str, Any] = Field(default_factory=dict)


class PneCareSettingsSchema(BaseModel):
    enabled: bool = True
    sensitivity_level: Literal[
        "general",
        "respiratory_sensitive",
        "asthma_sensitive",
        "chronic_lung",
    ] = "asthma_sensitive"
    in_app_notifications: bool = True
    browser_notifications: bool = False
    pm25_threshold: float = Field(default=60.0, ge=5.0, le=500.0)
    pm10_threshold: float = Field(default=100.0, ge=10.0, le=600.0)
    aqi_threshold: int = Field(default=101, ge=25, le=500)
    alert_on_predicted: bool = True


class PneCareAlertItem(BaseModel):
    id: int
    severity: str
    title: str
    message: str
    basis: str
    uncertainty_note: Optional[str] = None
    pm25_value: Optional[float] = None
    aqi_value: Optional[int] = None
    is_read: bool
    created_at: datetime


class PneCareAlertsResponse(BaseModel):
    enabled: bool
    sensitivity_level: str
    current_risk_level: str
    guidance: List[str]
    medical_disclaimer: str
    active_alerts: List[PneCareAlertItem]
    history: List[PneCareAlertItem]


class RouteRequest(BaseModel):
    start_lat: float = Field(..., ge=-90, le=90)
    start_lon: float = Field(..., ge=-180, le=180)
    end_lat: float = Field(..., ge=-90, le=90)
    end_lon: float = Field(..., ge=-180, le=180)
    travel_mode: Literal["walking", "cycling", "driving"] = "driving"


class RouteAlternative(BaseModel):
    route_id: str
    category: Literal["fastest", "lowest_exposure", "balanced"]
    label: str
    distance_km: float
    duration_min: float
    estimated_pm25: Optional[float] = None
    estimated_pm10: Optional[float] = None
    relative_exposure_score: Optional[float] = None
    cost_score: Optional[float] = None
    uncertainty_pm25: Optional[float] = None
    data_coverage_status: str
    coordinates: List[List[float]]  # [[lat, lon], ...]


class RouteResponse(BaseModel):
    service_available: bool
    provider: str
    travel_mode: str
    data_mode: DataMode
    spatial_coverage_sufficient: bool
    coverage_warning: str
    safety_disclaimer: str
    alternatives: List[RouteAlternative]
    error_message: Optional[str] = None


class SensorIngestRequest(BaseModel):
    device_id: str = Field(..., min_length=3, max_length=64, pattern=r"^[A-Za-z0-9_\-]+$")
    timestamp: datetime
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    pm25: float = Field(..., ge=0.0, le=2000.0)
    pm10: float = Field(..., ge=0.0, le=3000.0)
    temperature: float = Field(..., ge=-40.0, le=70.0)
    humidity: float = Field(..., ge=0.0, le=100.0)
    battery_voltage: Optional[float] = Field(default=None, ge=0.0, le=24.0)
    firmware_version: Optional[str] = None

    @field_validator("pm10")
    @classmethod
    def check_pm10_plausible(cls, v: float) -> float:
        return round(v, 3)


class SensorDeviceSummary(BaseModel):
    device_id: str
    latitude: float
    longitude: float
    status: str
    firmware_version: Optional[str] = None
    last_seen_at: datetime
    latest_pm25: Optional[float] = None
    latest_pm10: Optional[float] = None
    latest_temperature: Optional[float] = None
    latest_humidity: Optional[float] = None


class SensorValidationMetrics(BaseModel):
    matched_pairs: int
    tolerance_minutes: int
    pm25_mae: Optional[float] = None
    pm25_rmse: Optional[float] = None
    pm10_mae: Optional[float] = None
    pm10_rmse: Optional[float] = None
    pm25_interval_coverage_pct: Optional[float] = None
    pm10_interval_coverage_pct: Optional[float] = None
    calibration_disclaimer: str
    comparisons: List[Dict[str, Any]]
