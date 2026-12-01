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
    <div className="glass-card rounded-2xl p-5 flex flex-col justify-between transition-shadow hover:shadow-md">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          {title}
        </span>
        {icon && <div className="text-teal-600">{icon}</div>}
      </div>

      <div className="mt-3 flex items-baseline gap-1.5">
        <span className="text-3xl font-bold text-slate-900 tracking-tight">{value}</span>
        {unit && <span className="text-sm font-medium text-slate-500">{unit}</span>}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        {subtitle && <span className="text-xs text-slate-500">{subtitle}</span>}
        {badge && (
          <span className={`px-2 py-0.5 text-[11px] font-semibold rounded-full border ${badgeClass}`}>
            {badge}
          </span>
        )}
      </div>
    </div>
  );
}
