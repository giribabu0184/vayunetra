import type { ReactNode } from 'react';

interface MetricCardProps {
  title: string;
  value: string;
  unit?: string;
  subtitle?: string;
  badge?: string;
  badgeClass?: string;
  icon?: ReactNode;
}

export function MetricCard({
  title,
  value,
  unit,
  subtitle,
  badge,
  badgeClass = 'bg-slate-50 text-[#475569] border-slate-200',
  icon,
}: MetricCardProps) {
  return (
    <div className="surface-card rounded-2xl p-5 flex flex-col justify-between transition-shadow hover:shadow-card-hover min-w-0">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] truncate">
          {title}
        </span>
        {icon && (
          <div className="w-8 h-8 rounded-xl bg-slate-50 border border-slate-200/80 text-[#0F766E] flex items-center justify-center shrink-0">
            {icon}
          </div>
        )}
      </div>

      <div className="mt-3.5 flex items-baseline gap-1.5 min-w-0">
        <span className="text-[28px] sm:text-[32px] leading-none font-bold text-[#0F172A] tracking-tight tabular-nums truncate">
          {value}
        </span>
        {unit && <span className="text-xs sm:text-sm font-medium text-[#64748B] shrink-0">{unit}</span>}
      </div>

      <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
        {subtitle && (
          <span className="text-xs text-[#475569] leading-snug tabular-nums">{subtitle}</span>
        )}
        {badge && (
          <span
            className={`px-2.5 py-0.5 text-[11px] font-semibold rounded-full border ${badgeClass}`}
          >
            {badge}
          </span>
        )}
      </div>
    </div>
  );
}
