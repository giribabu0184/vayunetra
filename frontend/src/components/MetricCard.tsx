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
  badgeClass = 'bg-slate-100 text-slate-700 border-slate-200',
  icon,
}: MetricCardProps) {
  return (
    <div className="glass-card rounded-2xl p-3.5 sm:p-5 flex flex-col justify-between transition-shadow hover:shadow-md min-w-0">
      <div className="flex items-center justify-between gap-1.5">
        <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-slate-500 truncate">
          {title}
        </span>
        {icon && <div className="text-teal-600 shrink-0">{icon}</div>}
      </div>

      <div className="mt-2 sm:mt-3 flex items-baseline gap-1 min-w-0">
        <span className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight truncate">{value}</span>
        {unit && <span className="text-xs sm:text-sm font-medium text-slate-500 shrink-0">{unit}</span>}
      </div>

      <div className="mt-2 sm:mt-3 flex flex-wrap items-center justify-between gap-1.5">
        {subtitle && <span className="text-[11px] sm:text-xs text-slate-500 leading-tight">{subtitle}</span>}
        {badge && (
          <span className={`px-2 py-0.5 text-[10px] sm:text-[11px] font-semibold rounded-full border ${badgeClass}`}>
            {badge}
          </span>
        )}
      </div>
    </div>
  );
}
