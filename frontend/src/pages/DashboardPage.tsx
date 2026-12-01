import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Area,
  ComposedChart,
} from 'recharts';
import {
  Activity,
  Brain,
  CloudSun,
  Compass,
  Droplets,
  Gauge,
  Radio,
  Wind,
} from 'lucide-react';
import { DataModeBanner } from '../components/DataModeBanner';
import { MetricCard } from '../components/MetricCard';
import { ErrorState, LoadingState } from '../components/StateViews';
import { useAsyncData } from '../hooks/useAsyncData';
import { vayunetraApi } from '../services/apiClient';
import type { LocationConfig, RequestedMode } from '../types/api';
import { formatHourShort, formatUtcToLocal, getAqiBadgeStyle } from '../utils/formatters';

interface DashboardPageProps {
  location: LocationConfig;
  mode: RequestedMode;
  refreshKey: number;
}

export function DashboardPage({ location, mode, refreshKey }: DashboardPageProps) {
  const { data, loading, error, reload } = useAsyncData(
    () => vayunetraApi.getDashboardSummary(location, mode),
    [location.latitude, location.longitude, location.name, mode, refreshKey],
  );

  if (loading && !data) return <LoadingState label="Loading VayuNetra environmental dashboard..." />;
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return null;

  const { current, prediction, history, pnecare, model_status } = data;
  const chartRows = history.points.map((pt) => ({
    time: formatHourShort(pt.timestamp),
    pm25: pt.pm25,
    pm10: pt.pm10,
    temp: pt.temperature_c,
    humidity: pt.humidity_pct,
    wind: pt.wind_speed_ms,
  }));

  const predChartRows = [
    ...chartRows.slice(-12),
    ...(prediction.status === 'ready' && prediction.pm25
      ? [
          {
            time: 'Next 1h',
            pm25: prediction.pm25.point_estimate,
            pm25Range:
              prediction.pm25.lower_bound !== null && prediction.pm25.upper_bound !== null
                ? [prediction.pm25.lower_bound, prediction.pm25.upper_bound]
                : undefined,
            pm10: prediction.pm10?.point_estimate ?? null,
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-forest-900 via-forest-800 to-teal-700 text-white p-6 sm:p-8 shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full">
              <Radio className="w-3.5 h-3.5" />
              Location-Aware Environmental Intelligence
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold mt-3">{current.location_name}</h2>
            <p className="text-sm text-emerald-100/90 mt-1">
              Last updated: {formatUtcToLocal(current.last_updated_utc)} · Risk level:{' '}
              <span className="font-semibold text-white">{pnecare.current_risk_level}</span>
            </p>
          </div>

          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/15 min-w-[210px]">
            <div className="text-xs text-emerald-100">Model & Coverage Status</div>
            <div className="text-sm font-semibold mt-1">
              {model_status.ready
                ? `${model_status.selected_model_pm25} / ${model_status.selected_model_pm10}`
                : 'Models Not Trained'}
            </div>
            <div className="text-xs text-emerald-200 mt-1">
              {current.is_direct_local_station
                ? 'Direct local station active'
                : 'Regional / gap-aware mode'}
            </div>
          </div>
        </div>
      </div>

      {/* Explicit Data Mode Banner */}
      <DataModeBanner
        mode={current.data_mode}
        notice={current.monitoring_gap_notice}
        trainedOnSynthetic={prediction.trained_on_synthetic}
        syntheticWarning={prediction.synthetic_warning}
        apiErrors={current.api_errors}
      />

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <MetricCard
          title="Current PM2.5"
          value={current.pm25 !== null ? current.pm25.toFixed(1) : 'N/A'}
          unit="µg/m³"
          subtitle={`Mode: ${current.data_mode}`}
          badge={current.is_direct_local_station ? 'Direct Station' : 'Non-Local / Demo'}
          icon={<Wind className="w-5 h-5" />}
        />

        <MetricCard
          title="Current PM10"
          value={current.pm10 !== null ? current.pm10.toFixed(1) : 'N/A'}
          unit="µg/m³"
          subtitle="Particulate Matter <= 10 µm"
          badge={current.pm10 !== null ? 'Available' : 'Missing'}
          icon={<Activity className="w-5 h-5" />}
        />

        <MetricCard
          title="Indian AQI (CPCB)"
          value={current.aqi.estimated_aqi !== null ? String(current.aqi.estimated_aqi) : 'N/A'}
          subtitle={
            current.aqi.is_partial_estimate
              ? `Partial Est. (Driver: ${current.aqi.driving_pollutant ?? 'None'})`
              : `Driver: ${current.aqi.driving_pollutant ?? 'None'}`
          }
          badge={current.aqi.category}
          badgeClass={getAqiBadgeStyle(current.aqi.category)}
          icon={<Gauge className="w-5 h-5" />}
        />

        <MetricCard
          title="Next-Hour PM2.5 Forecast"
          value={
            prediction.status === 'ready' && prediction.pm25
              ? prediction.pm25.point_estimate.toFixed(1)
              : 'N/A'
          }
          unit="µg/m³"
          subtitle={
            prediction.conformal_calibrated && prediction.pm25
              ? `90% CI: ${prediction.pm25.lower_bound}–${prediction.pm25.upper_bound} µg/m³`
              : 'Interval uncalibrated'
          }
          badge={prediction.model_name ?? 'Model Unavailable'}
          badgeClass="bg-teal-100 text-teal-800 border-teal-300"
          icon={<Brain className="w-5 h-5" />}
        />
      </div>

      {/* Weather & Nearby Stations Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="glass-card rounded-2xl p-5 lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <CloudSun className="w-4 h-4 text-teal-600" />
              Meteorological Conditions
            </h3>
            <span className="text-xs text-slate-500">
              Source: {current.weather?.source ?? 'Unavailable'}
            </span>
          </div>

          {current.weather ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
                  <div className="text-xs text-slate-500">Temperature</div>
                  <div className="text-lg font-bold text-slate-900 mt-0.5">
                    {current.weather.temperature_c?.toFixed(1) ?? '—'} °C
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
                  <div className="text-xs text-slate-500 flex items-center gap-1">
                    <Droplets className="w-3 h-3" /> Humidity
                  </div>
                  <div className="text-lg font-bold text-slate-900 mt-0.5">
                    {current.weather.humidity_pct?.toFixed(0) ?? '—'} %
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
                  <div className="text-xs text-slate-500">Wind Speed</div>
                  <div className="text-lg font-bold text-slate-900 mt-0.5">
                    {current.weather.wind_speed_ms?.toFixed(1) ?? '—'} m/s
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
                  <div className="text-xs text-slate-500">Pressure</div>
                  <div className="text-lg font-bold text-slate-900 mt-0.5">
                    {current.weather.pressure_hpa?.toFixed(0) ?? '—'} hPa
                  </div>
                </div>
              </div>
              <p className="text-xs text-slate-500">{current.weather.resolution_note}</p>
            </>
          ) : (
            <p className="text-sm text-slate-500">Weather data currently unavailable.</p>
          )}
        </div>

        <div className="glass-card rounded-2xl p-5 space-y-3">
          <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Compass className="w-4 h-4 text-teal-600" />
            Nearby Verified Stations
          </h3>
          {current.nearest_stations.length > 0 ? (
            <ul className="space-y-2 max-h-40 overflow-y-auto pr-1">
              {current.nearest_stations.slice(0, 4).map((st) => (
                <li
                  key={st.station_id}
                  className="rounded-xl bg-slate-50 border border-slate-200/70 px-3 py-2 text-xs flex justify-between items-center"
                >
                  <div>
                    <div className="font-semibold text-slate-800">{st.name}</div>
                    <div className="text-slate-500">{st.distance_km.toFixed(1)} km away</div>
                  </div>
                  <div className="text-right font-semibold text-teal-700">
                    {st.pm25 !== null ? `${st.pm25} µg/m³` : 'No PM2.5'}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600">
              No live OpenAQ stations retrieved within {current.search_radius_km.toFixed(0)} km (or API key unconfigured).
            </div>
          )}
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Historical Particulate Trend ({history.data_mode})
              </h3>
              <p className="text-xs text-slate-500">Hourly PM2.5 and PM10 concentration (µg/m³)</p>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="time" tick={{ fontSize: 11 }} minTickGap={24} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="pm25" name="PM2.5 (µg/m³)" stroke="#0D9488" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="pm10" name="PM10 (µg/m³)" stroke="#2563EB" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Next-Hour Prediction & Conformal Interval
              </h3>
              <p className="text-xs text-slate-500">
                Recent trajectory with next-hour {prediction.model_name ?? 'model'} forecast
              </p>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={predChartRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="time" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="pm25Range"
                  name="90% Conformal Band"
                  fill="#99F6E4"
                  stroke="#14B8A6"
                />
                <Line type="monotone" dataKey="pm25" name="PM2.5 (µg/m³)" stroke="#0F2E24" strokeWidth={2.5} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Weather vs Pollution Chart */}
      <div className="glass-card rounded-2xl p-5">
        <h3 className="text-base font-semibold text-slate-900 mb-1">
          Meteorology vs Particulate Matter
        </h3>
        <p className="text-xs text-slate-500 mb-4">
          Temperature (°C) and Wind Speed (m/s) alongside PM2.5 (µg/m³)
        </p>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartRows}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="time" tick={{ fontSize: 11 }} minTickGap={24} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="pm25" name="PM2.5 (µg/m³)" stroke="#0D9488" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="temp" name="Temp (°C)" stroke="#EA580C" strokeWidth={1.8} dot={false} />
              <Line type="monotone" dataKey="wind" name="Wind (m/s)" stroke="#0284C7" strokeWidth={1.8} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
