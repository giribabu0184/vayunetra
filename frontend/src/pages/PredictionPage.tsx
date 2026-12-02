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
import { Brain, ShieldAlert } from 'lucide-react';
import { DataModeBanner } from '../components/DataModeBanner';
import { MetricCard } from '../components/MetricCard';
import { ErrorState, LoadingState } from '../components/StateViews';
import { useAsyncData } from '../hooks/useAsyncData';
import { vayunetraApi } from '../services/apiClient';
import type { LocationConfig, RequestedMode } from '../types/api';
import { formatUtcToLocal, getAqiBadgeStyle } from '../utils/formatters';

interface PredictionPageProps {
  location: LocationConfig;
  mode: RequestedMode;
  refreshKey: number;
}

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
    <div className="space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-white">AI Next-Hour Prediction & Conformal Intervals</h2>
        <p className="text-xs sm:text-sm text-slate-300 mt-1">
          Split conformal prediction intervals calibrated on held-out time-series residuals.
        </p>
      </div>

      <DataModeBanner
        mode={pred.data_mode}
        notice={`Forecast target timestamp: ${formatUtcToLocal(pred.target_timestamp_utc)} · ${pred.calibration_note}`}
        trainedOnSynthetic={pred.trained_on_synthetic}
        syntheticWarning={pred.synthetic_warning}
      />

      {pred.status !== 'ready' ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-700 mt-0.5" />
          <div>
            <h3 className="text-sm font-semibold text-amber-900">Prediction Unavailable ({pred.status})</h3>
            <p className="text-xs text-amber-800 mt-1">{pred.message}</p>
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
                ? `90% Interval: [${pred.pm25?.lower_bound}, ${pred.pm25?.upper_bound}] (width ${pred.pm25?.interval_width})`
                : 'Interval unavailable'
            }
            badge={pred.model_name ? `Model Estimate · ${pred.model_name}` : 'Model Estimate'}
            icon={<Brain className="w-5 h-5" />}
          />

          <MetricCard
            title="Predicted PM10 (+1h)"
            value={pred.pm10 ? pred.pm10.point_estimate.toFixed(1) : 'N/A'}
            unit="µg/m³"
            subtitle={
              pred.pm10?.lower_bound !== null && pred.pm10?.upper_bound !== null
                ? `90% Interval: [${pred.pm10?.lower_bound}, ${pred.pm10?.upper_bound}] (width ${pred.pm10?.interval_width})`
                : 'Interval unavailable'
            }
            badge={perf?.selected_model_pm10 ? `Model Estimate · ${perf.selected_model_pm10}` : 'Model Estimate'}
          />

          <MetricCard
            title="Projected Indian AQI"
            value={
              pred.estimated_aqi?.estimated_aqi !== null && pred.estimated_aqi?.estimated_aqi !== undefined
                ? String(pred.estimated_aqi.estimated_aqi)
                : 'N/A'
            }
            subtitle={`Partial PM2.5/PM10 Estimate · Driver: ${pred.estimated_aqi?.driving_pollutant ?? '—'}`}
            badge={pred.estimated_aqi?.category ?? 'Unavailable'}
            badgeClass={getAqiBadgeStyle(pred.estimated_aqi?.category ?? '')}
          />
        </div>
      )}

      {perf && perf.models_ready && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="glass-card rounded-2xl p-4 sm:p-5 min-w-0">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              Held-Out Test Comparison (PM2.5)
            </h3>
            <div className="h-[240px] sm:h-[280px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={pm25Comparison}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} width={34} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="RMSE" fill="#0D9488" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="MAE" fill="#2563EB" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="glass-card rounded-2xl p-4 sm:p-5 min-w-0">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              Actual vs Predicted (Held-Out Test Window)
            </h3>
            <div className="h-[240px] sm:h-[280px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={perf.evaluation_samples}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="timestamp" tick={false} />
                  <YAxis tick={{ fontSize: 10 }} width={34} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="actual_pm25" name="Actual PM2.5" stroke="#0F2E24" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="predicted_pm25" name="Predicted PM2.5" stroke="#14B8A6" strokeWidth={2} strokeDasharray="4 4" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {perf && perf.feature_importance.length > 0 && (
        <div className="glass-card rounded-2xl p-4 sm:p-5 min-w-0">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">
            Top Predictive Features (PM2.5)
          </h3>
          <div className="h-[260px] sm:h-[288px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={perf.feature_importance.slice(0, 10)} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 10 }} />
                <YAxis type="category" dataKey="feature" width={125} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="importance" fill="#0F2E24" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
