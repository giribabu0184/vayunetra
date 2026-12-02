import { AlertTriangle, Info, ShieldCheck } from 'lucide-react';
import { DataMode } from '../types/api';
import { getDataModeMeta } from '../utils/formatters';

interface DataModeBannerProps {
  mode: DataMode;
  notice: string;
  trainedOnSynthetic?: boolean;
  syntheticWarning?: string | null;
  apiErrors?: string[];
}

export function DataModeBanner({
  mode,
  notice,
  trainedOnSynthetic,
  syntheticWarning,
  apiErrors = [],
}: DataModeBannerProps) {
  const meta = getDataModeMeta(mode);

  return (
    <div className="glass-card rounded-2xl p-3.5 sm:p-4 space-y-2 border-l-4 border-l-teal-600 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {mode === 'REAL' ? (
            <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0" />
          ) : mode === 'MIXED' ? (
            <Info className="w-5 h-5 text-sky-700 shrink-0" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
          )}
          <span
            className={`px-2.5 py-0.5 text-xs font-semibold rounded-full border shrink-0 ${meta.badgeClass}`}
          >
            {meta.label}
          </span>
          <span className="text-xs text-slate-600 break-words">{meta.description}</span>
        </div>
      </div>

      <p className="text-xs sm:text-sm text-slate-700 leading-relaxed break-words">{notice}</p>

      {trainedOnSynthetic && syntheticWarning && (
        <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <span>{syntheticWarning}</span>
        </div>
      )}

      {apiErrors.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {apiErrors.map((err, i) => (
            <span
              key={i}
              className="text-xs bg-slate-100 text-slate-600 border border-slate-200 rounded-lg px-2.5 py-1"
            >
              External source note: {err}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
