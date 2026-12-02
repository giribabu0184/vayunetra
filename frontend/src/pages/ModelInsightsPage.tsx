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
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#F0FDFA] border border-[#99F6E4] text-[#0F766E] flex items-center justify-center shrink-0 mt-0.5">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#0F172A] tracking-tight">
              Model Architecture, Evaluation & Registry
            </h2>
            <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
              Chronological train / validation / calibration / test metrics without data leakage.
            </p>
          </div>
        </div>

        <button
          onClick={handleRetrain}
          disabled={retraining}
          className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] transition disabled:opacity-60 shadow-sm"
        >
          <RefreshCw className={`w-4 h-4 ${retraining ? 'animate-spin' : ''}`} />
          {retraining ? 'Retraining Pipeline...' : 'Run Training Pipeline'}
        </button>
      </div>

      {retrainStatus && (
        <div className="rounded-xl bg-[#F0FDFA] border border-[#99F6E4] px-4 py-2.5 text-xs text-[#0F766E] font-medium">
          {retrainStatus}
        </div>
      )}

      {perf.trained_on_synthetic && perf.synthetic_warning && (
        <div className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-4 flex items-start gap-3 text-xs text-[#B45309]">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{perf.synthetic_warning}</span>
        </div>
      )}

      {/* Architecture Overview */}
      <div className="surface-card rounded-2xl p-5 space-y-3.5">
        <h3 className="text-base font-semibold text-[#0F172A] flex items-center gap-2">
          <Layers className="w-4 h-4 text-[#0F766E]" />
          Spatial-Temporal Fusion & Uncertainty Architecture
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="rounded-xl bg-slate-50/90 border border-slate-200/80 p-4 space-y-1.5">
            <div className="font-bold text-[#0F172A]">1. Spatial Encoder</div>
            <p className="text-[#475569] leading-relaxed">
              Encodes station latitude/longitude, Haversine distance to target, nearby station readings, IDW proxy, and observation age.
            </p>
          </div>
          <div className="rounded-xl bg-slate-50/90 border border-slate-200/80 p-4 space-y-1.5">
            <div className="font-bold text-[#0F172A]">2. Temporal Encoder</div>
            <p className="text-[#475569] leading-relaxed">
              Captures 24-hour sequential pollution trajectories, cyclical hour/seasonality, lagged PM2.5/PM10, and meteorology via 2-layer LSTM & tree lags.
            </p>
          </div>
          <div className="rounded-xl bg-slate-50/90 border border-slate-200/80 p-4 space-y-1.5">
            <div className="font-bold text-[#0F172A]">3. Split Conformal Layer</div>
            <p className="text-[#475569] leading-relaxed">
              Computes distribution-free 90% prediction intervals on a strictly separate chronological calibration split.
            </p>
          </div>
        </div>
      </div>

      {/* Model Comparison Table */}
      <div className="surface-card rounded-2xl p-5 min-w-0">
        <h3 className="text-base font-semibold text-[#0F172A] mb-3.5">
          Model Evaluation Metrics (Held-Out Test Partition)
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[#64748B] bg-slate-50/70">
                <th className="py-2.5 px-3 font-semibold">Target</th>
                <th className="py-2.5 px-3 font-semibold">Model</th>
                <th className="py-2.5 px-3 font-semibold">Status</th>
                <th className="py-2.5 px-3 font-semibold">MAE</th>
                <th className="py-2.5 px-3 font-semibold">RMSE</th>
                <th className="py-2.5 px-3 font-semibold">R²</th>
                <th className="py-2.5 px-3 font-semibold">MAPE (%)</th>
                <th className="py-2.5 px-3 font-semibold">Dataset</th>
                <th className="py-2.5 px-3 font-semibold">Trained At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {perf.models.map((m, idx) => (
                <tr key={idx} className={m.is_selected ? 'bg-[#F0FDFA]/70' : 'hover:bg-slate-50/70'}>
                  <td className="py-2.5 px-3 font-mono font-bold uppercase text-[#334155]">
                    {m.target_variable}
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-[#0F172A]">
                    {m.model_name}{' '}
                    {m.is_selected && (
                      <span className="ml-1.5 px-2 py-0.5 rounded-full bg-[#0F766E] text-white text-[10px] font-semibold">
                        Selected
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-[#475569]">{m.status}</td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-[#334155]">{m.mae ?? '—'}</td>
                  <td className="py-2.5 px-3 font-mono tabular-nums font-semibold text-[#0F172A]">
                    {m.rmse ?? '—'}
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-[#334155]">{m.r2 ?? '—'}</td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-[#334155]">
                    {m.mape !== null ? `${m.mape}%` : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-[#475569]">
                    {m.dataset_source}{' '}
                    <span className="font-mono tabular-nums">({m.test_samples} test)</span>
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-[#64748B]">
                    {formatUtcToLocal(m.trained_at)}
                  </td>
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
            <div key={target} className="surface-card rounded-2xl p-5 space-y-3 text-xs">
              <div className="text-sm font-bold uppercase text-[#0F172A]">
                Conformal Calibration — {target}
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-slate-50/90 border border-slate-200/80 rounded-xl p-3">
                  <div className="text-[#64748B]">Target Coverage</div>
                  <div className="font-mono tabular-nums font-bold text-[#0F172A] text-sm mt-0.5">
                    {Math.round(info.coverage_level * 100)}%
                  </div>
                </div>
                <div className="bg-slate-50/90 border border-slate-200/80 rounded-xl p-3">
                  <div className="text-[#64748B]">Empirical Test Coverage</div>
                  <div className="font-mono tabular-nums font-bold text-[#0F172A] text-sm mt-0.5">
                    {info.empirical_test_coverage_pct ?? 'N/A'}%
                  </div>
                </div>
                <div className="bg-slate-50/90 border border-slate-200/80 rounded-xl p-3">
                  <div className="text-[#64748B]">Half-Width (±)</div>
                  <div className="font-mono tabular-nums font-bold text-[#0F172A] text-sm mt-0.5">
                    {info.quantile_radius ?? 'N/A'} µg/m³
                  </div>
                </div>
                <div className="bg-slate-50/90 border border-slate-200/80 rounded-xl p-3">
                  <div className="text-[#64748B]">Calibration Samples</div>
                  <div className="font-mono tabular-nums font-bold text-[#0F172A] text-sm mt-0.5">
                    {info.n_calibration}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
