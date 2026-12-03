import type { AQIBreakdown, DataMode, WeatherSnapshot } from '../types/api';

export function formatUtcToLocal(isoStr: string | null | undefined): string {
  if (!isoStr) return 'Unavailable';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return isoStr;
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatHourShort(isoStr: string): string {
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return isoStr;
  return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

export function getDataModeMeta(mode: DataMode): {
  label: string;
  badgeClass: string;
  description: string;
} {
  switch (mode) {
    case 'REAL':
      return {
        label: 'REAL DATA',
        badgeClass: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]',
        description: 'Live observations from verified external monitoring stations and weather APIs.',
      };
    case 'MIXED':
      return {
        label: 'MIXED MODE',
        badgeClass: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
        description: 'Live meteorological data combined with regional, sensor, or labelled demonstration AQ records.',
      };
    case 'SYNTHETIC':
    default:
      return {
        label: 'SYNTHETIC DEMO',
        badgeClass: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
        description: 'Artificially generated demonstration data. Not live ground-truth measurements.',
      };
  }
}

export function getAqiBadgeStyle(category: string): string {
  switch (category) {
    case 'Good':
      return 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]';
    case 'Satisfactory':
      return 'bg-[#F0FDFA] text-[#0F766E] border-[#99F6E4]';
    case 'Moderately Polluted':
      return 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]';
    case 'Poor':
    case 'Very Poor':
    case 'Severe':
      return 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

export interface CpcbCategoryInfo {
  category: string;
  range: string;
  meaning: string;
  pillClass: string;
}

export const CPCB_AQI_CATEGORIES: CpcbCategoryInfo[] = [
  {
    category: 'Good',
    range: '0–50',
    meaning: 'Clean air with minimal health impact; comfortable for outdoor exercise.',
    pillClass: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]',
  },
  {
    category: 'Satisfactory',
    range: '51–100',
    meaning: 'Acceptable for most people; unusually sensitive individuals may feel mild discomfort.',
    pillClass: 'bg-[#F0FDFA] text-[#0F766E] border-[#99F6E4]',
  },
  {
    category: 'Moderately Polluted',
    range: '101–200',
    meaning: 'People with asthma, lung or heart issues, children, and elders may feel discomfort.',
    pillClass: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  },
  {
    category: 'Poor',
    range: '201–300',
    meaning: 'Breathing discomfort on prolonged outdoor exposure; reduce heavy exertion.',
    pillClass: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
  },
  {
    category: 'Very Poor',
    range: '301–400',
    meaning: 'Respiratory illness risk on prolonged exposure; limit outdoor activity.',
    pillClass: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
  },
  {
    category: 'Severe',
    range: '401–500',
    meaning: 'Hazardous conditions affecting healthy people and seriously impacting sensitive groups.',
    pillClass: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
  },
];

const POLLUTANT_READABLE: Record<string, string> = {
  PM25: 'fine dust and smoke particles (PM2.5)',
  PM10: 'coarse road dust and airborne particles (PM10)',
  NO2: 'traffic and combustion nitrogen dioxide (NO2)',
  SO2: 'industrial sulfur dioxide (SO2)',
  CO: 'carbon monoxide (CO)',
  O3: 'ground-level ozone (O3)',
};

export function describeAqiInPlainLanguage(options: {
  aqi: AQIBreakdown | null | undefined;
  weather?: WeatherSnapshot | null;
  locationName?: string;
  nearestStationKm?: number | null;
  isDirectLocalStation?: boolean;
  isForecast?: boolean;
}): { headline: string; details: string } {
  const { aqi, weather, locationName, nearestStationKm, isDirectLocalStation, isForecast } = options;
  if (!aqi || aqi.estimated_aqi === null) {
    return {
      headline: 'Air quality category is currently unavailable.',
      details: 'Valid pollutant measurements are missing for this location or time window.',
    };
  }

  const matchedTier = CPCB_AQI_CATEGORIES.find((c) => c.category === aqi.category);
  const headline = matchedTier
    ? `${aqi.category} (AQI ${aqi.estimated_aqi}): ${matchedTier.meaning}`
    : `${aqi.category} (AQI ${aqi.estimated_aqi}).`;

  const parts: string[] = [];

  if (aqi.plain_language_summary) {
    parts.push(aqi.plain_language_summary);
  } else {
    const driver = aqi.driving_pollutant
      ? POLLUTANT_READABLE[aqi.driving_pollutant.toUpperCase()] ?? aqi.driving_pollutant
      : null;
    if (driver) {
      parts.push(`The main pollutant shaping this score is ${driver}.`);
    }
    if (isForecast) {
      parts.push(
        'This is an AI next-hour forecast AQI derived from predicted PM2.5 and PM10 — separate from official multi-pollutant station AQI.',
      );
    } else if (aqi.is_partial_estimate) {
      parts.push(
        'Because fewer than 3 CPCB pollutants were measured, this current AQI is labelled as a partial estimate.',
      );
    }
  }

  if (weather?.wind_speed_ms !== null && weather?.wind_speed_ms !== undefined) {
    if (weather.wind_speed_ms < 2.0) {
      parts.push(
        `Calm winds (${weather.wind_speed_ms.toFixed(1)} m/s) mean pollutants disperse slowly near ground level.`,
      );
    } else if (weather.wind_speed_ms >= 4.5) {
      parts.push(
        `Breezy winds (${weather.wind_speed_ms.toFixed(1)} m/s) help clear and dilute airborne particles faster.`,
      );
    } else {
      parts.push(
        `Light-to-moderate winds (${weather.wind_speed_ms.toFixed(1)} m/s) provide steady atmospheric mixing.`,
      );
    }
  }

  if (locationName && !isForecast) {
    if (isDirectLocalStation) {
      parts.push(`Readings come directly from a ground station within 5 km of ${locationName.split(',')[0]}.`);
    } else if (nearestStationKm !== null && nearestStationKm !== undefined) {
      parts.push(
        `No ground station sits inside 5 km of ${locationName.split(',')[0]}; readings reflect the nearest verified regional monitor (${nearestStationKm.toFixed(1)} km away).`,
      );
    }
  }

  return {
    headline,
    details: parts.join(' '),
  };
}
