import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, Brain, Gauge, ShieldAlert } from 'lucide-react';
import { DataModeBanner } from '../components/DataModeBanner';
import { MetricCard } from '../components/MetricCard';
import { ErrorState, LoadingState } from '../components/StateViews';
import { useAsyncData } from '../hooks/useAsyncData';
import { vayunetraApi } from '../services/apiClient';
import type { LocationConfig, RequestedMode } from '../types/api';
import { describeAqiInPlainLanguage, formatUtcToLocal, getAqiBadgeStyle } from '../utils/formatters';

interface PredictionPageProps {
  location: LocationConfig;
  mode: RequestedMode;
  refreshKey: number;
}

const CHART_TOOLTIP_STYLE = {
  backgroundColor: '#FFFFFF',
  borderRadius: '12px',
  border: '1px solid #E2E8F0',
  boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
  fontSize: '12px',
  color: '#0F172A',
};

export function PredictionPage({ location, mode, refreshKey }: PredictionPageProps) {
  const {
    data: pred,
    loading: l1,
    error: e1,
    reload: r1,
  } = useAsyncData(
    () => vayunetraApi.getNextHourPrediction(location, mode),
    [location.latitude, location.longitude, mode, refreshKey],
  );

  const { data: perf } = useAsyncData(
    () => vayunetraApi.getModelPerformance(),
    [refreshKey],
  );

  if (l1 && !pred) return <LoadingState label="Running next-hour conformal inference..." />;
  if (e1 && !pred) return <ErrorState message={e1} onRetry={r1} />;
  if (!pred) return null;

  const pm25Comparison = (perf?.models ?? [])
    .filter((m) => m.target_variable === 'pm25' && m.rmse !== null)
    .map((m) => ({
      name: m.model_name,
      RMSE: m.rmse,
      MAE: m.mae,
    }));

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#F0FDFA] border border-[#99F6E4] text-[#0F766E] flex items-center justify-center shrink-0 mt-0.5">
          <Brain className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#0F172A] tracking-tight">
            AI Next-Hour Prediction & Conformal Intervals
          </h2>
          <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
            Split conformal prediction intervals calibrated on held-out time-series residuals.
          </p>
        </div>
      </div>

      <DataModeBanner
        mode={pred.data_mode}
        notice={`Forecast target timestamp: ${formatUtcToLocal(pred.target_timestamp_utc)} · ${pred.calibration_note}`}
        trainedOnSynthetic={pred.trained_on_synthetic}
        syntheticWarning={pred.synthetic_warning}
      />

      {pred.status !== 'ready' ? (
        <div className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-5 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-semibold text-[#B45309]">
              Prediction Unavailable ({pred.status})
            </h3>
            <p className="text-xs text-[#B45309]/90 mt-1">{pred.message}</p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <MetricCard
            title="Predicted PM2.5 (+1h)"
            value={pred.pm25 ? pred.pm25.point_estimate.toFixed(1) : 'N/A'}
            unit="µg/m³"
            subtitle={
              pred.pm25?.lower_bound !== null && pred.pm25?.upper_bound !== null
                ? `90% CI: [${pred.pm25?.lower_bound}, ${pred.pm25?.upper_bound}] (±${pred.pm25?.interval_width})`
                : 'Interval unavailable'
            }
            badge={pred.model_name ? `Model Estimate · ${pred.model_name}` : 'Model Estimate'}
            badgeClass="bg-[#F0FDFA] text-[#0F766E] border-[#99F6E4]"
            icon={<Brain className="w-4 h-4" />}
          />

          <MetricCard
            title="Predicted PM10 (+1h)"
            value={pred.pm10 ? pred.pm10.point_estimate.toFixed(1) : 'N/A'}
            unit="µg/m³"
            subtitle={
              pred.pm10?.lower_bound !== null && pred.pm10?.upper_bound !== null
                ? `90% CI: [${pred.pm10?.lower_bound}, ${pred.pm10?.upper_bound}] (±${pred.pm10?.interval_width})`
                : 'Interval unavailable'
            }
            badge={perf?.selected_model_pm10 ? `Model Estimate · ${perf.selected_model_pm10}` : 'Model Estimate'}
            badgeClass="bg-[#F0FDFA] text-[#0F766E] border-[#99F6E4]"
            icon={<Activity className="w-4 h-4" />}
          />

          <MetricCard
            title="Next-Hour Forecast AQI"
            value={
              pred.estimated_aqi?.estimated_aqi !== null && pred.estimated_aqi?.estimated_aqi !== undefined
                ? String(pred.estimated_aqi.estimated_aqi)
                : 'N/A'
            }
            subtitle={`Model Est. (PM2.5/PM10) · Driver: ${pred.estimated_aqi?.driving_pollutant ?? '—'}`}
            badge={pred.estimated_aqi?.category ?? 'Unavailable'}
            badgeClass={getAqiBadgeStyle(pred.estimated_aqi?.category ?? '')}
            icon={<Gauge className="w-4 h-4" />}
          />
        </div>
      )}

      {pred.status === 'ready' && pred.estimated_aqi && (
        <div className="surface-card rounded-2xl p-4 sm:p-5 bg-[#F0FDFA]/50 border border-[#99F6E4]/80 space-y-1.5">
          <div className="text-xs font-semibold uppercase tracking-[0.06em] text-[#0F766E]">
            Plain-Language Forecast Summary (Not Official Station AQI)
          </div>
          <p className="text-sm font-semibold text-[#0F172A]">
            {describeAqiInPlainLanguage({ aqi: pred.estimated_aqi, isForecast: true }).headline}
          </p>
          <p className="text-xs text-[#475569] leading-relaxed">
            {describeAqiInPlainLanguage({ aqi: pred.estimated_aqi, isForecast: true }).details}
          </p>
        </div>
      )}

      {perf && perf.models_ready && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="surface-card rounded-2xl p-5 min-w-0">
            <h3 className="text-sm font-semibold text-[#0F172A] mb-3.5">
              Held-Out Test Comparison (PM2.5)
            </h3>
            <div className="h-[240px] sm:h-[280px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={pm25Comparison}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748B' }} axisLine={{ stroke: '#E2E8F0' }} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} width={34} />
                  <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: '12px', color: '#475569' }} />
                  <Bar dataKey="RMSE" fill="#0F766E" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="MAE" fill="#475569" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="surface-card rounded-2xl p-5 min-w-0">
            <h3 className="text-sm font-semibold text-[#0F172A] mb-3.5">
              Actual vs Predicted (Held-Out Test Window)
            </h3>
            <div className="h-[240px] sm:h-[280px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={perf.evaluation_samples}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="timestamp" tick={false} axisLine={{ stroke: '#E2E8F0' }} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} width={34} />
                  <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: '12px', color: '#475569' }} />
                  <Line type="monotone" dataKey="actual_pm25" name="Actual PM2.5" stroke="#0F172A" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="predicted_pm25" name="Predicted PM2.5" stroke="#0F766E" strokeWidth={2} strokeDasharray="4 4" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {perf && perf.feature_importance.length > 0 && (
        <div className="surface-card rounded-2xl p-5 min-w-0">
          <h3 className="text-sm font-semibold text-[#0F172A] mb-3.5">
            Top Predictive Features (PM2.5)
          </h3>
          <div className="h-[260px] sm:h-[288px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={perf.feature_importance.slice(0, 10)} layout="vertical">
                <CartesianGrid horizontal={false} strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis type="number" tick={{ fontSize: 10, fill: '#64748B' }} axisLine={{ stroke: '#E2E8F0' }} tickLine={false} />
                <YAxis type="category" dataKey="feature" width={130} tick={{ fontSize: 10, fill: '#475569' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                <Bar dataKey="importance" fill="#0F766E" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
