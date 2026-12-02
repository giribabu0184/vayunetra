import { useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronUp, Info, ShieldCheck } from 'lucide-react';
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
  const [expanded, setExpanded] = useState(false);
  const meta = getDataModeMeta(mode);
  const hasCaveats = Boolean(trainedOnSynthetic && syntheticWarning) || apiErrors.length > 0;

  return (
    <div className="surface-card rounded-2xl px-4 py-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2.5 min-w-0">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          {mode === 'REAL' ? (
            <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0" />
          ) : mode === 'MIXED' ? (
            <Info className="w-4 h-4 text-[#B45309] shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0" />
          )}

          <span
            className={`px-2.5 py-0.5 text-[11px] font-semibold rounded-full border shrink-0 ${meta.badgeClass}`}
          >
            {meta.label}
          </span>

          <p className="text-xs text-[#475569] truncate min-w-0" title={notice}>
            {notice || meta.description}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {trainedOnSynthetic && syntheticWarning && (
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-full bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]">
              <AlertTriangle className="w-3 h-3 shrink-0" />
              Synthetic training caveat
            </span>
          )}

          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-[#0F766E] hover:bg-teal-50 transition"
            aria-expanded={expanded}
          >
            <span>{expanded ? 'Hide details' : hasCaveats ? 'Provenance & caveats' : 'Details'}</span>
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mt-3 pt-3 border-t border-slate-100 space-y-2.5 text-xs">
          <div className="text-[#475569] leading-relaxed">
            <span className="font-semibold text-[#0F172A]">Data provenance: </span>
            {meta.description}
          </div>
          <p className="text-[#475569] leading-relaxed break-words">{notice}</p>

          {trainedOnSynthetic && syntheticWarning && (
            <div className="flex items-start gap-2 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] px-3 py-2 text-xs text-[#B45309]">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{syntheticWarning}</span>
            </div>
          )}

          {apiErrors.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-0.5">
              {apiErrors.map((err, i) => (
                <span
                  key={i}
                  className="text-xs bg-slate-50 text-[#475569] border border-slate-200 rounded-lg px-2.5 py-1"
                >
                  External source note: {err}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
