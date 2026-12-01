import { DataMode } from '../types/api';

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
        badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
        description: 'Live observations from verified external monitoring stations and weather APIs.',
      };
    case 'MIXED':
      return {
        label: 'MIXED MODE',
        badgeClass: 'bg-sky-100 text-sky-800 border-sky-300',
        description: 'Live meteorological data combined with regional, sensor, or labelled demonstration AQ records.',
      };
    case 'SYNTHETIC':
    default:
      return {
        label: 'SYNTHETIC DEMO',
        badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
        description: 'Artificially generated demonstration data. Not live ground-truth measurements.',
      };
  }
}

export function getAqiBadgeStyle(category: string): string {
  switch (category) {
    case 'Good':
      return 'bg-emerald-100 text-emerald-800 border-emerald-300';
    case 'Satisfactory':
      return 'bg-lime-100 text-lime-800 border-lime-300';
    case 'Moderately Polluted':
      return 'bg-amber-100 text-amber-900 border-amber-300';
    case 'Poor':
      return 'bg-orange-100 text-orange-900 border-orange-300';
    case 'Very Poor':
    case 'Severe':
      return 'bg-red-100 text-red-900 border-red-300';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-300';
  }
}
