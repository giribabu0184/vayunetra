"""SQLAlchemy ORM models for VayuNetra."""

from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


def utcnow() -> datetime:
    """Return timezone-aware UTC timestamp."""
    return datetime.now(timezone.utc)


class Station(Base):
    """External air-quality monitoring station metadata."""

    __tablename__ = "stations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    external_id: Mapped[str] = mapped_column(String(128), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(256))
    source: Mapped[str] = mapped_column(String(64), default="openaq")
    latitude: Mapped[float] = mapped_column(Float)
    longitude: Mapped[float] = mapped_column(Float)
    distance_km: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    country: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    city: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    parameters_json: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    last_observed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class AirQualityObservation(Base):
    """Measured, interpolated, or synthetic air-quality observation."""

    __tablename__ = "air_quality_observations"
    __table_args__ = (
        UniqueConstraint("station_id", "timestamp", "data_mode", name="uq_aq_station_ts_mode"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    station_id: Mapped[str] = mapped_column(String(128), index=True)
    station_name: Mapped[str] = mapped_column(String(256))
    latitude: Mapped[float] = mapped_column(Float)
    longitude: Mapped[float] = mapped_column(Float)
    distance_km: Mapped[float] = mapped_column(Float, default=0.0)
    timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    pm25: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    pm10: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    no2: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    so2: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    co: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    o3: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    nh3: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    pb: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    unit: Mapped[str] = mapped_column(String(32), default="µg/m³")
    source: Mapped[str] = mapped_column(String(64), default="openaq")
    data_mode: Mapped[str] = mapped_column(String(16), default="REAL", index=True)
    quality_status: Mapped[str] = mapped_column(String(64), default="valid")
    retrieved_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class WeatherObservation(Base):
    """Meteorological observation from Open-Meteo, NASA POWER, or synthetic fallback."""

    __tablename__ = "weather_observations"
    __table_args__ = (
        UniqueConstraint("latitude", "longitude", "timestamp", "source", name="uq_weather_loc_ts_src"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    latitude: Mapped[float] = mapped_column(Float)
    longitude: Mapped[float] = mapped_column(Float)
    timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    temperature_c: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    humidity_pct: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    wind_speed_ms: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    wind_direction_deg: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    pressure_hpa: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    precipitation_mm: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    solar_radiation_wm2: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    cloud_cover_pct: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    source: Mapped[str] = mapped_column(String(64))
    units_json: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    quality_status: Mapped[str] = mapped_column(String(64), default="valid")
    retrieved_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Prediction(Base):
    """Next-hour pollutant prediction with conformal prediction intervals."""

    __tablename__ = "predictions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    target_latitude: Mapped[float] = mapped_column(Float)
    target_longitude: Mapped[float] = mapped_column(Float)
    target_timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    issued_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    horizon_hours: Mapped[int] = mapped_column(Integer, default=1)

    pm25_point: Mapped[float] = mapped_column(Float)
    pm25_lower: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    pm25_upper: Mapped[Optional[float]] = mapped_column(Float, nullable=True)

    pm10_point: Mapped[float] = mapped_column(Float)
    pm10_lower: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    pm10_upper: Mapped[Optional[float]] = mapped_column(Float, nullable=True)

    estimated_aqi: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    aqi_category: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    confidence_level: Mapped[float] = mapped_column(Float, default=0.90)
    conformal_calibrated: Mapped[bool] = mapped_column(Boolean, default=False)
    model_name: Mapped[str] = mapped_column(String(64))
    model_version: Mapped[str] = mapped_column(String(64))
    data_mode: Mapped[str] = mapped_column(String(16), default="SYNTHETIC")
    trained_on_synthetic: Mapped[bool] = mapped_column(Boolean, default=True)


class ModelMetadata(Base):
    """Registered ML model metadata and evaluation metrics."""

    __tablename__ = "model_metadata"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    model_name: Mapped[str] = mapped_column(String(64), index=True)
    model_version: Mapped[str] = mapped_column(String(64))
    target_variable: Mapped[str] = mapped_column(String(32))
    is_selected: Mapped[bool] = mapped_column(Boolean, default=False)
    status: Mapped[str] = mapped_column(String(32), default="trained")
    mae: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    rmse: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    r2: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    mape: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    dataset_source: Mapped[str] = mapped_column(String(64))
    train_samples: Mapped[int] = mapped_column(Integer, default=0)
    val_samples: Mapped[int] = mapped_column(Integer, default=0)
    cal_samples: Mapped[int] = mapped_column(Integer, default=0)
    test_samples: Mapped[int] = mapped_column(Integer, default=0)
    artifact_path: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)
    trained_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class PneCarePreference(Base):
    """User preferences for PneCare preventive respiratory health alerts."""

    __tablename__ = "pnecare_preferences"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    profile_key: Mapped[str] = mapped_column(String(64), unique=True, default="default")
    enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    sensitivity_level: Mapped[str] = mapped_column(String(32), default="asthma_sensitive")
    in_app_notifications: Mapped[bool] = mapped_column(Boolean, default=True)
    browser_notifications: Mapped[bool] = mapped_column(Boolean, default=False)
    pm25_threshold: Mapped[float] = mapped_column(Float, default=60.0)
    pm10_threshold: Mapped[float] = mapped_column(Float, default=100.0)
    aqi_threshold: Mapped[int] = mapped_column(Integer, default=101)
    alert_on_predicted: Mapped[bool] = mapped_column(Boolean, default=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class Notification(Base):
    """Generated environmental exposure notification history."""

    __tablename__ = "notifications"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    alert_key: Mapped[str] = mapped_column(String(128), index=True)
    severity: Mapped[str] = mapped_column(String(32))
    title: Mapped[str] = mapped_column(String(256))
    message: Mapped[str] = mapped_column(Text)
    basis: Mapped[str] = mapped_column(String(32))  # measured | predicted
    uncertainty_note: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    pm25_value: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    aqi_value: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class SensorDevice(Base):
    """Registered low-cost hardware air-quality sensor node."""

    __tablename__ = "sensor_devices"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    device_id: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    latitude: Mapped[float] = mapped_column(Float)
    longitude: Mapped[float] = mapped_column(Float)
    status: Mapped[str] = mapped_column(String(32), default="online")
    firmware_version: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    last_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class SensorObservation(Base):
    """Time-series observation ingested from a physical or test sensor node."""

    __tablename__ = "sensor_observations"
    __table_args__ = (
        UniqueConstraint("device_id", "timestamp", name="uq_sensor_device_ts"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    device_pk: Mapped[int] = mapped_column(ForeignKey("sensor_devices.id"), index=True)
    device_id: Mapped[str] = mapped_column(String(64), index=True)
    timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    latitude: Mapped[float] = mapped_column(Float)
    longitude: Mapped[float] = mapped_column(Float)
    pm25: Mapped[float] = mapped_column(Float)
    pm10: Mapped[float] = mapped_column(Float)
    temperature: Mapped[float] = mapped_column(Float)
    humidity: Mapped[float] = mapped_column(Float)
    battery_voltage: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    received_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class RouteAnalysis(Base):
    """Persisted low-exposure route comparison summary."""

    __tablename__ = "route_analyses"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    start_lat: Mapped[float] = mapped_column(Float)
    start_lon: Mapped[float] = mapped_column(Float)
    end_lat: Mapped[float] = mapped_column(Float)
    end_lon: Mapped[float] = mapped_column(Float)
    travel_mode: Mapped[str] = mapped_column(String(32))
    alternatives_count: Mapped[int] = mapped_column(Integer, default=0)
    recommended_category: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    data_coverage_status: Mapped[str] = mapped_column(String(64))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
