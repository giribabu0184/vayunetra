import axios from 'axios';
import type {
  AirQualityHistoryResponse,
  CurrentAirQualityResponse,
  DashboardSummaryResponse,
  HealthResponse,
  LocationConfig,
  ModelPerformanceResponse,
  NextHourPredictionResponse,
  PneCareAlertsResponse,
  PneCareSettings,
  PredictionHistoryPoint,
  RequestedMode,
  RouteResponse,
  SensorDeviceSummary,
  SensorObservationItem,
  SensorValidationMetrics,
} from '../types/api';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.trim() || 'http://127.0.0.1:8000';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 45000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export function extractApiError(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const detail = (err.response?.data as { detail?: string } | undefined)?.detail;
    if (detail) return detail;
    if (err.code === 'ECONNABORTED') return 'Request timed out contacting VayuNetra backend.';
    if (!err.response) return `Cannot reach backend at ${API_BASE_URL}. Ensure FastAPI server is running.`;
    return `Server error (${err.response.status}): ${err.message}`;
  }
  return err instanceof Error ? err.message : 'Unexpected error occurred.';
}

function locParams(loc: LocationConfig, mode: RequestedMode) {
  return {
    lat: loc.latitude,
    lon: loc.longitude,
    location_name: loc.name,
    mode,
  };
}

export const vayunetraApi = {
  getApiBaseUrl: () => API_BASE_URL,

  getHealth: async (): Promise<HealthResponse> => {
    const { data } = await apiClient.get<HealthResponse>('/api/health');
    return data;
  },

  getDashboardSummary: async (
    loc: LocationConfig,
    mode: RequestedMode,
  ): Promise<DashboardSummaryResponse> => {
    const { data } = await apiClient.get<DashboardSummaryResponse>(
      '/api/dashboard/summary',
      { params: locParams(loc, mode) },
    );
    return data;
  },

  getCurrentAirQuality: async (
    loc: LocationConfig,
    mode: RequestedMode,
  ): Promise<CurrentAirQualityResponse> => {
    const { data } = await apiClient.get<CurrentAirQualityResponse>(
      '/api/air-quality/current',
      { params: locParams(loc, mode) },
    );
    return data;
  },

  getAirQualityHistory: async (
    loc: LocationConfig,
    mode: RequestedMode,
    hours = 72,
  ): Promise<AirQualityHistoryResponse> => {
    const { data } = await apiClient.get<AirQualityHistoryResponse>(
      '/api/air-quality/history',
      { params: { ...locParams(loc, mode), hours } },
    );
    return data;
  },

  getNextHourPrediction: async (
    loc: LocationConfig,
    mode: RequestedMode,
  ): Promise<NextHourPredictionResponse> => {
    const { data } = await apiClient.get<NextHourPredictionResponse>(
      '/api/predictions/next-hour',
      { params: locParams(loc, mode) },
    );
    return data;
  },

  getPredictionHistory: async (limit = 48): Promise<PredictionHistoryPoint[]> => {
    const { data } = await apiClient.get<PredictionHistoryPoint[]>(
      '/api/predictions/history',
      { params: { limit } },
    );
    return data;
  },

  getModelPerformance: async (): Promise<ModelPerformanceResponse> => {
    const { data } = await apiClient.get<ModelPerformanceResponse>(
      '/api/predictions/model-performance',
    );
    return data;
  },

  retrainModels: async (): Promise<{ status: string; model_version: string }> => {
    const { data } = await apiClient.post('/api/model/retrain', {}, { timeout: 120000 });
    return data;
  },

  getPneCareSettings: async (): Promise<PneCareSettings> => {
    const { data } = await apiClient.get<PneCareSettings>('/api/pnecare/settings');
    return data;
  },

  savePneCareSettings: async (payload: PneCareSettings): Promise<PneCareSettings> => {
    const { data } = await apiClient.post<PneCareSettings>('/api/pnecare/settings', payload);
    return data;
  },

  getPneCareAlerts: async (
    loc: LocationConfig,
    mode: RequestedMode,
  ): Promise<PneCareAlertsResponse> => {
    const { data } = await apiClient.get<PneCareAlertsResponse>(
      '/api/pnecare/alerts',
      { params: locParams(loc, mode) },
    );
    return data;
  },

  triggerTestAlert: async () => {
    const { data } = await apiClient.post('/api/pnecare/alerts/test');
    return data;
  },

  markAllAlertsRead: async () => {
    const { data } = await apiClient.post('/api/pnecare/alerts/mark-read');
    return data;
  },

  getRouteAlternatives: async (payload: {
    start_lat: number;
    start_lon: number;
    end_lat: number;
    end_lon: number;
    travel_mode: 'walking' | 'cycling' | 'driving';
  }): Promise<RouteResponse> => {
    const { data } = await apiClient.post<RouteResponse>('/api/routes/alternatives', payload);
    return data;
  },

  ingestSensorObservation: async (payload: {
    device_id: string;
    timestamp: string;
    latitude: number;
    longitude: number;
    pm25: number;
    pm10: number;
    temperature: number;
    humidity: number;
  }) => {
    const { data } = await apiClient.post('/api/sensors/ingest', payload);
    return data;
  },

  getLatestSensors: async (): Promise<{ count: number; devices: SensorDeviceSummary[] }> => {
    const { data } = await apiClient.get('/api/sensors/latest');
    return data;
  },

  getSensorHistory: async (deviceId?: string): Promise<{ count: number; observations: SensorObservationItem[] }> => {
    const { data } = await apiClient.get('/api/sensors/history', {
      params: deviceId ? { device_id: deviceId } : {},
    });
    return data;
  },

  getSensorValidation: async (toleranceMinutes = 35): Promise<SensorValidationMetrics> => {
    const { data } = await apiClient.get<SensorValidationMetrics>('/api/sensors/validation', {
      params: { tolerance_minutes: toleranceMinutes },
    });
    return data;
  },

  getValidationCsvUrl: (toleranceMinutes = 35) =>
    `${API_BASE_URL}/api/sensors/validation/csv?tolerance_minutes=${toleranceMinutes}`,
};
