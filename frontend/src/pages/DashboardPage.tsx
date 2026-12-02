import { useEffect } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  Brain,
  CloudSun,
  Compass,
  Cpu,
  Droplets,
  Gauge,
  HeartPulse,
  Navigation,
  Radio,
  Wind,
} from 'lucide-react';
import { DataModeBanner } from '../components/DataModeBanner';
import { MetricCard } from '../components/MetricCard';
import { ErrorState, LoadingState } from '../components/StateViews';
import { useAsyncData } from '../hooks/useAsyncData';
import type { PageId } from '../layouts/AppLayout';
import { vayunetraApi } from '../services/apiClient';
import type { DataMode, LocationConfig, RequestedMode } from '../types/api';
import {
  formatHourShort,
  formatUtcToLocal,
  getAqiBadgeStyle,
  getDataModeMeta,
} from '../utils/formatters';

interface DashboardPageProps {
  location: LocationConfig;
  mode: RequestedMode;
  refreshKey: number;
  onNavigate?: (page: PageId) => void;
  onDataModeObserved?: (mode: DataMode) => void;
}

export function DashboardPage({
  location,
  mode,
  refreshKey,
  onNavigate,
  onDataModeObserved,
}: DashboardPageProps) {
  const { data, loading, error, reload } = useAsyncData(
    () => vayunetraApi.getDashboardSummary(location, mode),
    [location.latitude, location.longitude, location.name, mode, refreshKey],
  );

  useEffect(() => {
    if (data?.current?.data_mode && onDataModeObserved) {
      onDataModeObserved(data.current.data_mode);
    }
  }, [data?.current?.data_mode, onDataModeObserved]);

  if (loading && !data) return <LoadingState label="Loading VayuNetra environmental intelligence..." />;
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return null;

  const { current, prediction, history, pnecare, model_status } = data;
  const modeMeta = getDataModeMeta(current.data_mode);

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

  const shortcuts: Array<{ id: PageId; label: string; icon: typeof Wind; tone: string }> = [
    { id: 'live-aq', label: 'Live AQ Map', icon: Wind, tone: 'text-emerald-600 bg-emerald-50 border-emerald-200' },
    { id: 'prediction', label: 'Forecast', icon: Brain, tone: 'text-cyan-700 bg-cyan-50 border-cyan-200' },
    { id: 'pnecare', label: 'PneCare', icon: HeartPulse, tone: 'text-rose-600 bg-rose-50 border-rose-200' },
    { id: 'routes', label: 'Smart Routes', icon: Navigation, tone: 'text-blue-700 bg-blue-50 border-blue-200' },
    { id: 'sensors', label: 'Sensors', icon: Cpu, tone: 'text-amber-700 bg-amber-50 border-amber-200' },
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Welcome Banner (Mobile & Desktop) */}
      <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-teal-950 to-emerald-950 border border-emerald-500/25 text-white p-5 sm:p-7 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 px-2.5 py-1 rounded-full">
                <Radio className="w-3.5 h-3.5" />
                VayuNetra Live Intelligence
              </span>
              <span className={`px-2.5 py-0.5 text-[11px] font-bold rounded-full border ${modeMeta.badgeClass}`}>
                {modeMeta.label}
              </span>
            </div>
            <h2 className="text-xl sm:text-3xl font-bold mt-3 leading-snug break-words">
              {current.location_name}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              Updated: {formatUtcToLocal(current.last_updated_utc)} · Respiratory Risk:{' '}
              <span className="font-semibold text-cyan-300">{pnecare.current_risk_level}</span>
            </p>
          </div>

          <div className="bg-slate-900/70 backdrop-blur-md rounded-2xl p-3.5 sm:p-4 border border-slate-700/80 md:min-w-[230px]">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">
              Active Forecast Models
            </div>
            <div className="text-xs sm:text-sm font-semibold text-white mt-1">
              {model_status.ready
                ? `${model_status.selected_model_pm25} / ${model_status.selected_model_pm10}`
                : 'Models Not Trained'}
            </div>
            <div className="text-[11px] text-emerald-300 mt-1">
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

      {/* Primary KPI Grid (2-column compact Android layout -> 4-column desktop) */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <MetricCard
          title="Current PM2.5"
          value={current.pm25 !== null ? current.pm25.toFixed(1) : 'N/A'}
          unit="µg/m³"
          subtitle={current.data_mode === 'REAL' ? 'Measured · Regional Station' : `Mode: ${current.data_mode}`}
          badge={current.is_direct_local_station ? 'Measured (Local)' : current.data_mode === 'REAL' ? 'Measured (Regional)' : 'Demo / Mixed'}
          icon={<Wind className="w-4 h-4 sm:w-5 sm:h-5" />}
        />

        <MetricCard
          title="Current PM10"
          value={current.pm10 !== null ? current.pm10.toFixed(1) : 'N/A'}
          unit="µg/m³"
          subtitle="Coarse particulate <=10 µm"
          badge={current.pm10 !== null ? (current.data_mode === 'REAL' ? 'Measured' : 'Available') : 'Missing'}
          icon={<Activity className="w-4 h-4 sm:w-5 sm:h-5" />}
        />

        <MetricCard
          title="Indian AQI (CPCB)"
          value={current.aqi.estimated_aqi !== null ? String(current.aqi.estimated_aqi) : 'N/A'}
          subtitle={
            current.aqi.is_partial_estimate
              ? `Partial Est. (${current.aqi.driving_pollutant ?? 'None'})`
              : `Driver: ${current.aqi.driving_pollutant ?? 'None'}`
          }
          badge={current.aqi.category}
          badgeClass={getAqiBadgeStyle(current.aqi.category)}
          icon={<Gauge className="w-4 h-4 sm:w-5 sm:h-5" />}
        />

        <MetricCard
          title="Next-Hour PM2.5"
          value={
            prediction.status === 'ready' && prediction.pm25
              ? prediction.pm25.point_estimate.toFixed(1)
              : 'N/A'
          }
          unit="µg/m³"
          subtitle={
            prediction.conformal_calibrated && prediction.pm25
              ? `Model Estimate · 90% CI: ${prediction.pm25.lower_bound}–${prediction.pm25.upper_bound}`
              : 'Model Estimate · Interval uncalibrated'
          }
          badge={prediction.model_name ? `Model Estimate (${prediction.model_name})` : 'Unavailable'}
          badgeClass="bg-teal-100 text-teal-800 border-teal-300"
          icon={<Brain className="w-4 h-4 sm:w-5 sm:h-5" />}
        />
      </div>

      {/* Quick Navigation Shortcuts */}
      {onNavigate && (
        <div className="glass-card rounded-2xl p-3.5 sm:p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2.5">
            Quick Navigation
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {shortcuts.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => onNavigate(item.id)}
                  className={`min-h-[44px] flex items-center justify-center sm:justify-start gap-2 px-3 py-2 rounded-xl border text-xs font-semibold transition hover:brightness-95 ${item.tone}`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Weather & Nearby Stations Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="glass-card rounded-2xl p-4 sm:p-5 lg:col-span-2 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm sm:text-base font-semibold text-slate-900 flex items-center gap-2">
              <CloudSun className="w-4 h-4 text-teal-600" />
              Weather & Atmospheric Conditions
            </h3>
            <span className="text-xs text-slate-500">
              Source: {current.weather?.source ?? 'Unavailable'}
            </span>
          </div>

          {current.weather ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                  <div className="text-xs text-slate-500">Temperature</div>
                  <div className="text-base sm:text-lg font-bold text-slate-900 mt-0.5">
                    {current.weather.temperature_c?.toFixed(1) ?? '—'} °C
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                  <div className="text-xs text-slate-500 flex items-center gap-1">
                    <Droplets className="w-3 h-3" /> Humidity
                  </div>
                  <div className="text-base sm:text-lg font-bold text-slate-900 mt-0.5">
                    {current.weather.humidity_pct?.toFixed(0) ?? '—'} %
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                  <div className="text-xs text-slate-500">Wind Speed</div>
                  <div className="text-base sm:text-lg font-bold text-slate-900 mt-0.5">
                    {current.weather.wind_speed_ms?.toFixed(1) ?? '—'} m/s
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                  <div className="text-xs text-slate-500">Pressure</div>
                  <div className="text-base sm:text-lg font-bold text-slate-900 mt-0.5">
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

        <div className="glass-card rounded-2xl p-4 sm:p-5 space-y-3">
          <h3 className="text-sm sm:text-base font-semibold text-slate-900 flex items-center gap-2">
            <Compass className="w-4 h-4 text-teal-600" />
            Nearby Verified Stations
          </h3>
          {current.nearest_stations.length > 0 ? (
            <ul className="space-y-2 max-h-44 overflow-y-auto pr-1">
              {current.nearest_stations.slice(0, 4).map((st) => (
                <li
                  key={st.station_id}
                  className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2 text-xs flex justify-between items-center gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-800 truncate">{st.name}</div>
                    <div className="text-slate-500">{st.distance_km.toFixed(1)} km away</div>
                  </div>
                  <div className="text-right font-semibold text-teal-700 shrink-0">
                    {st.pm25 !== null ? `${st.pm25} µg/m³` : 'No PM2.5'}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600">
              No live OpenAQ stations retrieved within {current.search_radius_km.toFixed(0)} km.
            </div>
          )}
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        <div className="glass-card rounded-2xl p-4 sm:p-5 min-w-0">
          <div className="mb-3">
            <h3 className="text-sm sm:text-base font-semibold text-slate-900">
              Recent Particulate Observations ({history.data_mode})
            </h3>
            <p className="text-xs text-slate-500">Hourly PM2.5 and PM10 concentration (µg/m³)</p>
          </div>
          <div className="h-[240px] sm:h-[280px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="time" tick={{ fontSize: 10 }} minTickGap={24} />
                <YAxis tick={{ fontSize: 10 }} width={34} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line type="monotone" dataKey="pm25" name="PM2.5 (µg/m³)" stroke="#0D9488" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="pm10" name="PM10 (µg/m³)" stroke="#2563EB" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4 sm:p-5 min-w-0">
          <div className="mb-3">
            <h3 className="text-sm sm:text-base font-semibold text-slate-900">
              Next-Hour Prediction & Conformal Interval
            </h3>
            <p className="text-xs text-slate-500">
              Recent trajectory with next-hour {prediction.model_name ?? 'model'} forecast
            </p>
          </div>
          <div className="h-[240px] sm:h-[280px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={predChartRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="time" tick={{ fontSize: 10 }} minTickGap={16} />
                <YAxis tick={{ fontSize: 10 }} width={34} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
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
      <div className="glass-card rounded-2xl p-4 sm:p-5 min-w-0">
        <h3 className="text-sm sm:text-base font-semibold text-slate-900 mb-1">
          Meteorology vs Particulate Matter
        </h3>
        <p className="text-xs text-slate-500 mb-3">
          Temperature (°C) and Wind Speed (m/s) alongside PM2.5 (µg/m³)
        </p>
        <div className="h-[220px] sm:h-[260px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartRows}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="time" tick={{ fontSize: 10 }} minTickGap={24} />
              <YAxis tick={{ fontSize: 10 }} width={34} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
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
