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
