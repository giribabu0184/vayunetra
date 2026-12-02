import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Layers,
  RefreshCw,
} from 'lucide-react';
import { ErrorState, LoadingState } from '../components/StateViews';
import { useAsyncData } from '../hooks/useAsyncData';
import { extractApiError, vayunetraApi } from '../services/apiClient';
import { formatUtcToLocal } from '../utils/formatters';

interface ModelInsightsPageProps {
  refreshKey: number;
  onRetrained: () => void;
}

export function ModelInsightsPage({ refreshKey, onRetrained }: ModelInsightsPageProps) {
  const {
    data: perf,
    loading,
    error,
    reload,
  } = useAsyncData(() => vayunetraApi.getModelPerformance(), [refreshKey]);

  const [retraining, setRetraining] = useState(false);
  const [retrainStatus, setRetrainStatus] = useState<string | null>(null);

  const handleRetrain = async () => {
    setRetraining(true);
    setRetrainStatus(null);
    try {
      const res = await vayunetraApi.retrainModels();
      setRetrainStatus(`Retraining completed (${res.model_version}).`);
      void reload();
      onRetrained();
    } catch (err) {
      setRetrainStatus(extractApiError(err));
    } finally {
      setRetraining(false);
    }
  };

  if (loading && !perf) return <LoadingState label="Loading model registry and evaluation metrics..." />;
  if (error && !perf) return <ErrorState message={error} onRetry={reload} />;
  if (!perf) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
            <Activity className="w-6 h-6 text-cyan-400 shrink-0" />
            Model Architecture, Evaluation & Registry
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            Chronological train / validation / calibration / test metrics without data leakage.
          </p>
        </div>

        <button
          onClick={handleRetrain}
          disabled={retraining}
          className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold hover:bg-emerald-400 transition disabled:opacity-60"
        >
          <RefreshCw className={`w-4 h-4 ${retraining ? 'animate-spin' : ''}`} />
          {retraining ? 'Retraining Pipeline...' : 'Run Training Pipeline'}
        </button>
      </div>

      {retrainStatus && (
        <div className="rounded-xl bg-teal-50 border border-teal-200 px-4 py-2.5 text-xs text-teal-900 font-medium">
          {retrainStatus}
        </div>
      )}

      {perf.trained_on_synthetic && perf.synthetic_warning && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3 text-xs text-amber-900">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <span>{perf.synthetic_warning}</span>
        </div>
      )}

      {/* Architecture Overview */}
      <div className="glass-card rounded-2xl p-5 space-y-3">
        <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
          <Layers className="w-4 h-4 text-teal-600" />
          Spatial-Temporal Fusion & Uncertainty Architecture
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1">
            <div className="font-bold text-slate-900">1. Spatial Encoder</div>
            <p className="text-slate-600">
              Encodes station latitude/longitude, Haversine distance to target, nearby station readings, IDW proxy, and observation age.
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1">
            <div className="font-bold text-slate-900">2. Temporal Encoder</div>
            <p className="text-slate-600">
              Captures 24-hour sequential pollution trajectories, cyclical hour/seasonality, lagged PM2.5/PM10, and meteorology via 2-layer LSTM & tree lags.
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1">
            <div className="font-bold text-slate-900">3. Split Conformal Layer</div>
            <p className="text-slate-600">
              Computes distribution-free 90% prediction intervals on a strictly separate chronological calibration split.
            </p>
          </div>
        </div>
      </div>

      {/* Model Comparison Table */}
      <div className="glass-card rounded-2xl p-4 sm:p-5 min-w-0">
        <h3 className="text-base font-semibold text-slate-900 mb-3">
          Model Evaluation Metrics (Held-Out Test Partition)
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500">
              <th className="py-2 pr-4">Target</th>
              <th className="py-2 pr-4">Model</th>
              <th className="py-2 pr-4">Status</th>
              <th className="py-2 pr-4">MAE</th>
              <th className="py-2 pr-4">RMSE</th>
              <th className="py-2 pr-4">R²</th>
              <th className="py-2 pr-4">MAPE (%)</th>
              <th className="py-2 pr-4">Dataset</th>
              <th className="py-2">Trained At</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {perf.models.map((m, idx) => (
              <tr key={idx} className={m.is_selected ? 'bg-teal-50/60' : ''}>
                <td className="py-2.5 pr-4 font-bold uppercase text-slate-700">{m.target_variable}</td>
                <td className="py-2.5 pr-4 font-semibold text-slate-900">
                  {m.model_name}{' '}
                  {m.is_selected && (
                    <span className="ml-1.5 px-2 py-0.5 rounded-full bg-teal-600 text-white text-[10px]">
                      Selected
                    </span>
                  )}
                </td>
                <td className="py-2.5 pr-4">{m.status}</td>
                <td className="py-2.5 pr-4">{m.mae ?? '—'}</td>
                <td className="py-2.5 pr-4 font-semibold">{m.rmse ?? '—'}</td>
                <td className="py-2.5 pr-4">{m.r2 ?? '—'}</td>
                <td className="py-2.5 pr-4">{m.mape !== null ? `${m.mape}%` : '—'}</td>
                <td className="py-2.5 pr-4">{m.dataset_source} ({m.test_samples} test)</td>
                <td className="py-2.5 text-slate-500">{formatUtcToLocal(m.trained_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </div>

      {/* Conformal Summary */}
      {Object.keys(perf.conformal_summary).length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Object.entries(perf.conformal_summary).map(([target, info]) => (
            <div key={target} className="glass-card rounded-2xl p-5 space-y-2 text-xs">
              <div className="text-sm font-bold uppercase text-slate-900">
                Conformal Calibration — {target}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="bg-slate-50 rounded-lg p-2.5">
                  Target Coverage: <strong>{Math.round(info.coverage_level * 100)}%</strong>
                </div>
                <div className="bg-slate-50 rounded-lg p-2.5">
                  Empirical Test Coverage:{' '}
                  <strong>{info.empirical_test_coverage_pct ?? 'N/A'}%</strong>
                </div>
                <div className="bg-slate-50 rounded-lg p-2.5">
                  Half-Width (±): <strong>{info.quantile_radius ?? 'N/A'} µg/m³</strong>
                </div>
                <div className="bg-slate-50 rounded-lg p-2.5">
                  Calibration Samples: <strong>{info.n_calibration}</strong>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
