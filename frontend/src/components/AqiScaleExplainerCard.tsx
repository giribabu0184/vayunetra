import { BookOpen, HeartPulse, Info } from 'lucide-react';
import type { AQIBreakdown, WeatherSnapshot } from '../types/api';
import {
  CPCB_AQI_CATEGORIES,
  describeAqiInPlainLanguage,
  getAqiBadgeStyle,
} from '../utils/formatters';

interface AqiScaleExplainerCardProps {
  currentAqi: AQIBreakdown;
  forecastAqi?: AQIBreakdown | null;
  weather?: WeatherSnapshot | null;
  locationName?: string;
  nearestStationKm?: number | null;
  isDirectLocalStation?: boolean;
  pnecareRiskLevel?: string;
  pnecareTopTip?: string;
  onOpenPneCare?: () => void;
}

export function AqiScaleExplainerCard({
  currentAqi,
  forecastAqi,
  weather,
  locationName,
  nearestStationKm,
  isDirectLocalStation,
  pnecareRiskLevel,
  pnecareTopTip,
  onOpenPneCare,
}: AqiScaleExplainerCardProps) {
  const plain = describeAqiInPlainLanguage({
    aqi: currentAqi,
    weather,
    locationName,
    nearestStationKm,
    isDirectLocalStation,
    isForecast: false,
  });

  return (
    <div className="surface-card rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm sm:text-base font-semibold text-[#0F172A] flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-[#0F766E] shrink-0" />
          What Today&apos;s AQI Means in Simple Language
        </h3>
        <span className="text-[11px] font-medium text-[#64748B]">
          CPCB National Air Quality Index Scale
        </span>
      </div>

      {/* Plain-Language Summary */}
      <div className="rounded-xl bg-[#F0FDFA]/60 border border-[#99F6E4]/80 p-4 space-y-1.5">
        <p className="text-sm font-semibold text-[#0F172A] leading-snug">{plain.headline}</p>
        <p className="text-xs text-[#475569] leading-relaxed">{plain.details}</p>
      </div>

      {/* Official/Current vs Forecast AQI Distinction */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div className="rounded-xl bg-slate-50/90 border border-slate-200/80 p-3.5 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[#0F172A]">Current Observed AQI</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${getAqiBadgeStyle(currentAqi.category)}`}
            >
              {currentAqi.estimated_aqi ?? 'N/A'} · {currentAqi.category}
            </span>
          </div>
          <p className="text-[11px] text-[#475569] leading-relaxed">
            {currentAqi.is_partial_estimate
              ? `Partial estimate from ${currentAqi.available_pollutants.join(', ') || 'available data'}. Official CPCB NAQI requires at least 3 pollutants including PM2.5 or PM10.`
              : `Meets CPCB minimum criteria (${currentAqi.available_pollutants.join(', ')}). Maximum sub-index sets the overall AQI.`}
          </p>
        </div>

        {forecastAqi ? (
          <div className="rounded-xl bg-slate-50/90 border border-slate-200/80 p-3.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#0F172A]">Next-Hour Forecast AQI (Model Est.)</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${getAqiBadgeStyle(forecastAqi.category)}`}
              >
                {forecastAqi.estimated_aqi ?? 'N/A'} · {forecastAqi.category}
              </span>
            </div>
            <p className="text-[11px] text-[#475569] leading-relaxed">
              Derived via CPCB sub-indices from ML-predicted next-hour PM2.5 and PM10 — clearly separate from official current station AQI.
            </p>
          </div>
        ) : (
          <div className="rounded-xl bg-slate-50/90 border border-slate-200/80 p-3.5 flex items-start gap-2 text-[11px] text-[#64748B]">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#0F766E]" />
            <span>
              Forecast AQI is calculated from next-hour predicted PM2.5 and PM10 when the ML forecast is ready.
            </span>
          </div>
        )}
      </div>

      {/* PneCare Quick Preventive Guidance Row */}
      {pnecareRiskLevel && (
        <div className="rounded-xl bg-slate-50/80 border border-slate-200/80 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <HeartPulse className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" />
            <div className="min-w-0 text-xs">
              <span className="font-semibold text-[#0F172A]">
                PneCare Preventive Status ({pnecareRiskLevel} Risk):{' '}
              </span>
              <span className="text-[#475569]">
                {pnecareTopTip ?? 'Preventive guidance active under your configured thresholds.'}
              </span>
            </div>
          </div>
          {onOpenPneCare && (
            <button
              type="button"
              onClick={onOpenPneCare}
              className="min-h-[38px] shrink-0 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#0F766E] hover:bg-[#F0FDFA] transition"
            >
              Adjust Sensitivity
            </button>
          )}
        </div>
      )}

      {/* CPCB 6-Tier Classification Scale */}
      <div className="space-y-2">
        <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B]">
          CPCB Pollution Severity Categories (Good → Severe)
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {CPCB_AQI_CATEGORIES.map((tier) => {
            const isCurrent = tier.category === currentAqi.category;
            return (
              <div
                key={tier.category}
                className={`rounded-xl border p-2.5 text-left transition ${
                  isCurrent
                    ? 'bg-white border-[#0F766E] ring-2 ring-[#0F766E]/20 shadow-sm'
                    : 'bg-slate-50/70 border-slate-200/80'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${tier.pillClass}`}>
                    {tier.range}
                  </span>
                  {isCurrent && (
                    <span className="text-[10px] font-bold text-[#0F766E]">Now</span>
                  )}
                </div>
                <div className="text-xs font-semibold text-[#0F172A] mt-1.5">{tier.category}</div>
                <p className="text-[11px] text-[#64748B] leading-snug mt-0.5">{tier.meaning}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
