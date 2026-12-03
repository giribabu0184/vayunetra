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
import { AqiScaleExplainerCard } from '../components/AqiScaleExplainerCard';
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

const CHART_TOOLTIP_STYLE = {
  backgroundColor: '#FFFFFF',
  borderRadius: '12px',
  border: '1px solid #E2E8F0',
  boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
  fontSize: '12px',
  color: '#0F172A',
};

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

  const shortcuts: Array<{ id: PageId; label: string; icon: typeof Wind }> = [
    { id: 'live-aq', label: 'Live AQ Map', icon: Wind },
    { id: 'prediction', label: 'Forecast', icon: Brain },
    { id: 'pnecare', label: 'PneCare', icon: HeartPulse },
    { id: 'routes', label: 'Smart Routes', icon: Navigation },
    { id: 'sensors', label: 'Sensors', icon: Cpu },
  ];

  const riskPillClass =
    pnecare.current_risk_level === 'High'
      ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
      : pnecare.current_risk_level === 'Elevated'
      ? 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]'
      : 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]';

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Architectural Light Editorial Hero Location Card */}
      <div className="surface-card rounded-2xl bg-gradient-to-br from-[#F0FDFA] via-white to-[#F8FAFC] p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider bg-white text-[#0F766E] border border-[#99F6E4] px-2.5 py-0.5 rounded-full">
                <Radio className="w-3 h-3" />
                Live Intelligence
              </span>
              <span className={`px-2.5 py-0.5 text-[11px] font-semibold rounded-full border ${modeMeta.badgeClass}`}>
                {modeMeta.label}
              </span>
              <span className={`px-2.5 py-0.5 text-[11px] font-semibold rounded-full border ${riskPillClass}`}>
                Risk: {pnecare.current_risk_level}
              </span>
            </div>

            <h2 className="text-xl sm:text-2xl lg:text-[28px] font-bold text-[#0F172A] tracking-tight mt-3 leading-snug break-words">
              {current.location_name}
            </h2>
            <p className="text-xs sm:text-sm text-[#475569] mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>
                Updated{' '}
                <span className="font-mono tabular-nums text-[#0F172A] font-medium">
                  {formatUtcToLocal(current.last_updated_utc)}
                </span>
              </span>
              <span className="text-slate-300">·</span>
              <span className="font-mono tabular-nums text-xs text-[#64748B]">
                {current.latitude.toFixed(4)}°N, {current.longitude.toFixed(4)}°E
              </span>
            </p>
          </div>

          <div className="bg-white/95 rounded-2xl p-3.5 sm:p-4 border border-slate-200/90 shadow-sm md:min-w-[240px] shrink-0">
            <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#64748B]">
              Active Forecast Models
            </div>
            <div className="text-xs sm:text-sm font-semibold text-[#0F172A] mt-1">
              {model_status.ready
                ? `${model_status.selected_model_pm25} / ${model_status.selected_model_pm10}`
                : 'Models Not Trained'}
            </div>
            <div className="text-[11px] font-medium text-[#0F766E] mt-1">
              {current.is_direct_local_station
                ? 'Direct local station active'
                : 'Regional / gap-aware mode'}
            </div>
          </div>
        </div>
      </div>

      {/* Consolidated Data Provenance & Scientific Transparency Strip */}
      <DataModeBanner
        mode={current.data_mode}
        notice={current.monitoring_gap_notice}
        trainedOnSynthetic={prediction.trained_on_synthetic}
        syntheticWarning={prediction.synthetic_warning}
        apiErrors={current.api_errors}
      />

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4">
        <MetricCard
          title="Current PM2.5"
          value={current.pm25 !== null ? current.pm25.toFixed(1) : 'N/A'}
          unit="µg/m³"
          subtitle={current.data_mode === 'REAL' ? 'Fine particulate ≤2.5 µm' : `Mode: ${current.data_mode}`}
          badge={
            current.is_direct_local_station
              ? 'Measured · Local'
              : current.data_mode === 'REAL'
              ? 'Measured · Regional'
              : 'Demo / Mixed'
          }
          badgeClass={
            current.data_mode === 'REAL'
              ? 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]'
              : 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]'
          }
          icon={<Wind className="w-4 h-4" />}
        />

        <MetricCard
          title="Current PM10"
          value={current.pm10 !== null ? current.pm10.toFixed(1) : 'N/A'}
          unit="µg/m³"
          subtitle="Coarse particulate ≤10 µm"
          badge={
            current.pm10 !== null
              ? current.data_mode === 'REAL'
                ? 'Measured · Regional'
                : 'Available'
              : 'Missing'
          }
          badgeClass={
            current.pm10 !== null && current.data_mode === 'REAL'
              ? 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]'
              : 'bg-slate-50 text-[#475569] border-slate-200'
          }
          icon={<Activity className="w-4 h-4" />}
        />

        <MetricCard
          title="Current AQI (CPCB)"
          value={current.aqi.estimated_aqi !== null ? String(current.aqi.estimated_aqi) : 'N/A'}
          subtitle={
            current.aqi.is_partial_estimate
              ? `Partial Observed Est. · Driver: ${current.aqi.driving_pollutant ?? 'None'}`
              : `CPCB Official Min. Met · Driver: ${current.aqi.driving_pollutant ?? 'None'}`
          }
          badge={current.aqi.category}
          badgeClass={getAqiBadgeStyle(current.aqi.category)}
          icon={<Gauge className="w-4 h-4" />}
        />

        <MetricCard
          title="Next-Hour Forecast"
          value={
            prediction.status === 'ready' && prediction.pm25
              ? prediction.pm25.point_estimate.toFixed(1)
              : 'N/A'
          }
          unit="µg/m³ PM2.5"
          subtitle={
            prediction.status === 'ready' && prediction.pm25
              ? `${
                  prediction.estimated_aqi?.estimated_aqi !== null &&
                  prediction.estimated_aqi?.estimated_aqi !== undefined
                    ? `Forecast AQI: ${prediction.estimated_aqi.estimated_aqi} (${prediction.estimated_aqi.category}) · `
                    : ''
                }${
                  prediction.conformal_calibrated
                    ? `90% CI: ${prediction.pm25.lower_bound}–${prediction.pm25.upper_bound}`
                    : 'Interval uncalibrated'
                }`
              : 'Forecast unavailable'
          }
          badge={prediction.model_name ? `Model Estimate · ${prediction.model_name}` : 'Unavailable'}
          badgeClass="bg-[#F0FDFA] text-[#0F766E] border-[#99F6E4]"
          icon={<Brain className="w-4 h-4" />}
        />
      </div>

      {/* Plain-Language AQI Explanation, CPCB Scale & Personal Risk Status */}
      <AqiScaleExplainerCard
        currentAqi={current.aqi}
        forecastAqi={prediction.status === 'ready' ? prediction.estimated_aqi : null}
        weather={current.weather}
        locationName={current.location_name}
        nearestStationKm={current.nearest_stations[0]?.distance_km ?? null}
        isDirectLocalStation={current.is_direct_local_station}
        pnecareRiskLevel={pnecare.current_risk_level}
        pnecareTopTip={pnecare.guidance[0]}
        onOpenPneCare={onNavigate ? () => onNavigate('pnecare') : undefined}
      />

      {/* Quick Navigation Shortcuts (Unified Neutral Editorial Cards) */}
      {onNavigate && (
        <div className="surface-card rounded-2xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] mb-2.5">
            Quick Navigation
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {shortcuts.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => onNavigate(item.id)}
                  className="min-h-[44px] flex items-center justify-center sm:justify-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#0F172A] hover:border-teal-600/40 hover:bg-[#F0FDFA]/50 hover:shadow-sm transition"
                >
                  <Icon className="w-4 h-4 text-[#475569] shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Weather & Nearby Stations Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="surface-card rounded-2xl p-5 lg:col-span-2 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm sm:text-base font-semibold text-[#0F172A] flex items-center gap-2">
              <CloudSun className="w-4 h-4 text-[#0F766E]" />
              Weather & Atmospheric Conditions
            </h3>
            <span className="text-xs text-[#64748B]">
              Source: {current.weather?.source ?? 'Unavailable'}
            </span>
          </div>

          {current.weather ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl bg-slate-50/90 border border-slate-200/80 p-3.5">
                  <div className="text-xs text-[#64748B]">Temperature</div>
                  <div className="text-lg font-bold text-[#0F172A] tabular-nums mt-1">
                    {current.weather.temperature_c?.toFixed(1) ?? '—'} <span className="text-xs font-medium text-[#64748B]">°C</span>
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50/90 border border-slate-200/80 p-3.5">
                  <div className="text-xs text-[#64748B] flex items-center gap-1">
                    <Droplets className="w-3 h-3 text-[#475569]" /> Humidity
                  </div>
                  <div className="text-lg font-bold text-[#0F172A] tabular-nums mt-1">
                    {current.weather.humidity_pct?.toFixed(0) ?? '—'} <span className="text-xs font-medium text-[#64748B]">%</span>
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50/90 border border-slate-200/80 p-3.5">
                  <div className="text-xs text-[#64748B]">Wind Speed</div>
                  <div className="text-lg font-bold text-[#0F172A] tabular-nums mt-1">
                    {current.weather.wind_speed_ms?.toFixed(1) ?? '—'} <span className="text-xs font-medium text-[#64748B]">m/s</span>
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50/90 border border-slate-200/80 p-3.5">
                  <div className="text-xs text-[#64748B]">Pressure</div>
                  <div className="text-lg font-bold text-[#0F172A] tabular-nums mt-1">
                    {current.weather.pressure_hpa?.toFixed(0) ?? '—'} <span className="text-xs font-medium text-[#64748B]">hPa</span>
                  </div>
                </div>
              </div>
              <p className="text-xs text-[#64748B]">{current.weather.resolution_note}</p>
            </>
          ) : (
            <p className="text-sm text-[#64748B]">Weather data currently unavailable.</p>
          )}
        </div>

        <div className="surface-card rounded-2xl p-5 space-y-3.5">
          <h3 className="text-sm sm:text-base font-semibold text-[#0F172A] flex items-center gap-2">
            <Compass className="w-4 h-4 text-[#0F766E]" />
            Nearby Verified Stations
          </h3>
          {current.nearest_stations.length > 0 ? (
            <ul className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {current.nearest_stations.slice(0, 4).map((st) => (
                <li
                  key={st.station_id}
                  className="rounded-xl bg-slate-50/90 border border-slate-200/80 px-3 py-2.5 text-xs flex justify-between items-center gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[#0F172A] truncate">{st.name}</div>
                    <div className="text-[#64748B] font-mono tabular-nums text-[11px]">
                      {st.distance_km.toFixed(1)} km away
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums font-semibold text-[#0F766E] shrink-0">
                    {st.pm25 !== null ? `${st.pm25} µg/m³` : 'No PM2.5'}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-[#475569]">
              No live OpenAQ stations retrieved within{' '}
              <span className="font-mono tabular-nums">{current.search_radius_km.toFixed(0)}</span> km.
            </div>
          )}
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
        <div className="surface-card rounded-2xl p-5 min-w-0">
          <div className="mb-3.5">
            <h3 className="text-sm sm:text-base font-semibold text-[#0F172A]">
              Recent Particulate Observations ({history.data_mode})
            </h3>
            <p className="text-xs text-[#64748B]">Hourly PM2.5 and PM10 concentration (µg/m³)</p>
          </div>
          <div className="h-[240px] sm:h-[280px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartRows}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="time" tick={{ fontSize: 10, fill: '#64748B' }} axisLine={{ stroke: '#E2E8F0' }} tickLine={false} minTickGap={24} />
                <YAxis tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} width={34} />
                <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: '12px', color: '#475569' }} />
                <Line type="monotone" dataKey="pm25" name="PM2.5 (µg/m³)" stroke="#0F766E" strokeWidth={2.2} dot={false} />
                <Line type="monotone" dataKey="pm10" name="PM10 (µg/m³)" stroke="#334155" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="surface-card rounded-2xl p-5 min-w-0">
          <div className="mb-3.5">
            <h3 className="text-sm sm:text-base font-semibold text-[#0F172A]">
              Next-Hour Prediction & Conformal Interval
            </h3>
            <p className="text-xs text-[#64748B]">
              Recent trajectory with next-hour {prediction.model_name ?? 'model'} forecast
            </p>
          </div>
          <div className="h-[240px] sm:h-[280px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={predChartRows}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="time" tick={{ fontSize: 10, fill: '#64748B' }} axisLine={{ stroke: '#E2E8F0' }} tickLine={false} minTickGap={16} />
                <YAxis tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} width={34} />
                <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: '12px', color: '#475569' }} />
                <Area
                  type="monotone"
                  dataKey="pm25Range"
                  name="90% Conformal Band"
                  fill="#CCFBF1"
                  stroke="#0F766E"
                  strokeOpacity={0.5}
                />
                <Line type="monotone" dataKey="pm25" name="PM2.5 (µg/m³)" stroke="#0F172A" strokeWidth={2.5} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Weather vs Pollution Chart */}
      <div className="surface-card rounded-2xl p-5 min-w-0">
        <h3 className="text-sm sm:text-base font-semibold text-[#0F172A] mb-1">
          Meteorology vs Particulate Matter
        </h3>
        <p className="text-xs text-[#64748B] mb-3.5">
          Temperature (°C) and Wind Speed (m/s) alongside PM2.5 (µg/m³)
        </p>
        <div className="h-[220px] sm:h-[260px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartRows}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="time" tick={{ fontSize: 10, fill: '#64748B' }} axisLine={{ stroke: '#E2E8F0' }} tickLine={false} minTickGap={24} />
              <YAxis tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} width={34} />
              <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
              <Legend wrapperStyle={{ fontSize: '12px', color: '#475569' }} />
              <Line type="monotone" dataKey="pm25" name="PM2.5 (µg/m³)" stroke="#0F766E" strokeWidth={2.2} dot={false} />
              <Line type="monotone" dataKey="temp" name="Temp (°C)" stroke="#B45309" strokeWidth={1.8} dot={false} />
              <Line type="monotone" dataKey="wind" name="Wind (m/s)" stroke="#0369A1" strokeWidth={1.8} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
