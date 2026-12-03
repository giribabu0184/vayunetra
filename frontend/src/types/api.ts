export type DataMode = 'REAL' | 'MIXED' | 'SYNTHETIC';
export type RequestedMode = 'auto' | 'real' | 'synthetic';

export interface LocationConfig {
  name: string;
  latitude: number;
  longitude: number;
}

export interface AQIBreakdown {
  estimated_aqi: number | null;
  category: string;
  color: string;
  is_partial_estimate: boolean;
  driving_pollutant: string | null;
  sub_indices: Record<string, number>;
  available_pollutants: string[];
  missing_pollutants: string[];
  methodology_note: string;
  plain_language_summary?: string | null;
}

export interface StationInfo {
  station_id: string;
  name: string;
  source: string;
  latitude: number;
  longitude: number;
  distance_km: number;
  last_observed_at: string | null;
  pm25: number | null;
  pm10: number | null;
  quality_status: string;
}

export interface WeatherSnapshot {
  timestamp: string;
  temperature_c: number | null;
  humidity_pct: number | null;
  wind_speed_ms: number | null;
  wind_direction_deg: number | null;
  pressure_hpa: number | null;
  precipitation_mm: number | null;
  solar_radiation_wm2: number | null;
  cloud_cover_pct: number | null;
  source: string;
  resolution_note: string;
  quality_status: string;
  retrieved_at: string;
}

export interface CurrentAirQualityResponse {
  location_name: string;
  latitude: number;
  longitude: number;
  data_mode: DataMode;
  is_direct_local_station: boolean;
  monitoring_gap_notice: string;
  last_updated_utc: string;
  pm25: number | null;
  pm10: number | null;
  no2: number | null;
  so2: number | null;
  co: number | null;
  o3: number | null;
  aqi: AQIBreakdown;
  weather: WeatherSnapshot | null;
  nearest_stations: StationInfo[];
  search_radius_km: number;
  api_errors: string[];
}

export interface AirQualityHistoryPoint {
  timestamp: string;
  pm25: number | null;
  pm10: number | null;
  temperature_c: number | null;
  humidity_pct: number | null;
  wind_speed_ms: number | null;
  data_mode: string;
  source: string;
}

export interface AirQualityHistoryResponse {
  latitude: number;
  longitude: number;
  data_mode: DataMode;
  count: number;
  points: AirQualityHistoryPoint[];
}

export interface PredictionInterval {
  point_estimate: number;
  lower_bound: number | null;
  upper_bound: number | null;
  interval_width: number | null;
  unit: string;
}

export interface NextHourPredictionResponse {
  status: 'ready' | 'model_not_ready' | 'insufficient_data';
  message: string | null;
  target_latitude: number;
  target_longitude: number;
  issued_at_utc: string;
  target_timestamp_utc: string;
  horizon_hours: number;
  model_name: string | null;
  model_version: string | null;
  data_mode: DataMode;
  trained_on_synthetic: boolean;
  synthetic_warning: string | null;
  confidence_level: number;
  conformal_calibrated: boolean;
  calibration_note: string;
  pm25: PredictionInterval | null;
  pm10: PredictionInterval | null;
  estimated_aqi: AQIBreakdown | null;
}

export interface PredictionHistoryPoint {
  target_timestamp: string;
  issued_at: string;
  pm25_point: number;
  pm25_lower: number | null;
  pm25_upper: number | null;
  pm10_point: number;
  pm10_lower: number | null;
  pm10_upper: number | null;
  estimated_aqi: number | null;
  model_name: string;
  data_mode: string;
}

export interface ModelPerformanceItem {
  model_name: string;
  model_version: string;
  target_variable: string;
  is_selected: boolean;
  status: string;
  mae: number | null;
  rmse: number | null;
  r2: number | null;
  mape: number | null;
  dataset_source: string;
  train_samples: number;
  val_samples: number;
  cal_samples: number;
  test_samples: number;
  trained_at: string;
}

export interface ModelPerformanceResponse {
  models_ready: boolean;
  selected_model_pm25: string | null;
  selected_model_pm10: string | null;
  trained_on_synthetic: boolean;
  synthetic_warning: string | null;
  models: ModelPerformanceItem[];
  feature_importance: Array<{ feature: string; importance: number }>;
  evaluation_samples: Array<{
    timestamp: string;
    actual_pm25: number;
    predicted_pm25: number;
    residual_pm25: number;
  }>;
  conformal_summary: Record<string, {
    coverage_level: number;
    quantile_radius: number | null;
    n_calibration: number;
    empirical_test_coverage_pct: number | null;
    calibrated: boolean;
  }>;
}

export interface PneCareSettings {
  enabled: boolean;
  sensitivity_level: 'general' | 'respiratory_sensitive' | 'asthma_sensitive' | 'chronic_lung';
  in_app_notifications: boolean;
  browser_notifications: boolean;
  pm25_threshold: number;
  pm10_threshold: number;
  aqi_threshold: number;
  alert_on_predicted: boolean;
}

export interface PneCareAlertItem {
  id: number;
  severity: string;
  title: string;
  message: string;
  basis: string;
  uncertainty_note: string | null;
  pm25_value: number | null;
  aqi_value: number | null;
  is_read: boolean;
  created_at: string;
}

export interface PneCareAlertsResponse {
  enabled: boolean;
  sensitivity_level: string;
  current_risk_level: string;
  guidance: string[];
  medical_disclaimer: string;
  active_alerts: PneCareAlertItem[];
  history: PneCareAlertItem[];
}

export interface RouteAlternative {
  route_id: string;
  category: 'fastest' | 'lowest_exposure' | 'balanced';
  label: string;
  distance_km: number;
  duration_min: number;
  estimated_pm25: number | null;
  estimated_pm10: number | null;
  relative_exposure_score: number | null;
  cost_score: number | null;
  uncertainty_pm25: number | null;
  data_coverage_status: string;
  coordinates: [number, number][];
}

export interface RouteResponse {
  service_available: boolean;
  provider: string;
  travel_mode: string;
  data_mode: DataMode;
  spatial_coverage_sufficient: boolean;
  coverage_warning: string;
  safety_disclaimer: string;
  alternatives: RouteAlternative[];
  error_message: string | null;
}

export interface SensorDeviceSummary {
  device_id: string;
  latitude: number;
  longitude: number;
  status: string;
  firmware_version: string | null;
  last_seen_at: string;
  latest_pm25: number | null;
  latest_pm10: number | null;
  latest_temperature: number | null;
  latest_humidity: number | null;
}

export interface SensorObservationItem {
  device_id: string;
  timestamp: string;
  latitude: number;
  longitude: number;
  pm25: number;
  pm10: number;
  temperature: number;
  humidity: number;
  battery_voltage: number | null;
}

export interface SensorValidationMetrics {
  matched_pairs: number;
  tolerance_minutes: number;
  pm25_mae: number | null;
  pm25_rmse: number | null;
  pm10_mae: number | null;
  pm10_rmse: number | null;
  pm25_interval_coverage_pct: number | null;
  pm10_interval_coverage_pct: number | null;
  calibration_disclaimer: string;
  comparisons: Array<Record<string, unknown>>;
}

export interface HealthResponse {
  status: string;
  app_name: string;
  timestamp_utc: string;
  database_connected: boolean;
  models_ready: boolean;
  active_data_mode: string;
  external_services: Record<string, unknown>;
}

export interface DashboardSummaryResponse {
  current: CurrentAirQualityResponse;
  prediction: NextHourPredictionResponse;
  history: {
    data_mode: DataMode;
    count: number;
    points: AirQualityHistoryPoint[];
  };
  pnecare: PneCareAlertsResponse;
  model_status: {
    ready: boolean;
    selected_model_pm25: string | null;
    selected_model_pm10: string | null;
    trained_on_synthetic: boolean;
  };
}
