import { useState, type ReactNode } from 'react';
import {
  Activity,
  Bell,
  Brain,
  Cpu,
  Download,
  HeartPulse,
  LayoutDashboard,
  MapPin,
  MoreHorizontal,
  Navigation,
  RefreshCw,
  Settings,
  SlidersHorizontal,
  WifiOff,
  Wind,
  X,
} from 'lucide-react';
import type { InstallOutcome } from '../hooks/usePwaInstall';
import type { DataMode, LocationConfig, RequestedMode } from '../types/api';
import { formatUtcToLocal } from '../utils/formatters';
import { VayuNetraLogo } from '../components/VayuNetraLogo';

export type PageId =
  | 'dashboard'
  | 'live-aq'
  | 'prediction'
  | 'pnecare'
  | 'routes'
  | 'sensors'
  | 'models'
  | 'settings';

interface AppLayoutProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  location: LocationConfig;
  dataMode: RequestedMode;
  effectiveDataMode?: DataMode;
  onChangeMode: (mode: RequestedMode) => void;
  onRefresh: () => void;
  isOnline: boolean;
  lastSyncUtc: string | null;
  canInstall: boolean;
  isStandalone: boolean;
  onInstall: () => Promise<InstallOutcome>;
  swUpdateAvailable: boolean;
  onApplySwUpdate: () => void;
  children: ReactNode;
}

type NavGroup = 'MONITORING' | 'INTELLIGENCE & HEALTH' | 'SYSTEM';

const NAV_ITEMS: Array<{
  id: PageId;
  label: string;
  shortLabel: string;
  group: NavGroup;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Dashboard', group: 'MONITORING', icon: LayoutDashboard },
  { id: 'live-aq', label: 'Live Air Quality', shortLabel: 'Live AQ', group: 'MONITORING', icon: Wind },
  { id: 'prediction', label: 'AI Prediction', shortLabel: 'Forecast', group: 'MONITORING', icon: Brain },
  { id: 'pnecare', label: 'PneCare Health', shortLabel: 'PneCare', group: 'INTELLIGENCE & HEALTH', icon: HeartPulse },
  { id: 'routes', label: 'Smart Routes', shortLabel: 'Routes', group: 'INTELLIGENCE & HEALTH', icon: Navigation },
  { id: 'sensors', label: 'Sensor Validation', shortLabel: 'Sensors', group: 'INTELLIGENCE & HEALTH', icon: Cpu },
  { id: 'models', label: 'Model Insights', shortLabel: 'Models', group: 'SYSTEM', icon: Activity },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', group: 'SYSTEM', icon: Settings },
];

const NAV_GROUPS: NavGroup[] = ['MONITORING', 'INTELLIGENCE & HEALTH', 'SYSTEM'];
const PRIMARY_MOBILE_TABS: PageId[] = ['dashboard', 'live-aq', 'prediction', 'pnecare'];
const MORE_MENU_ITEMS: PageId[] = ['routes', 'sensors', 'models', 'settings'];

function getModePill(mode: RequestedMode, effective?: DataMode): { label: string; cls: string } {
  const shown = mode === 'synthetic' ? 'SYNTHETIC' : mode === 'real' ? 'REAL' : effective || 'AUTO';
  if (shown === 'REAL') {
    return { label: 'REAL', cls: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]' };
  }
  if (shown === 'MIXED' || shown === 'SYNTHETIC') {
    return { label: shown, cls: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]' };
  }
  return { label: 'AUTO', cls: 'bg-white text-slate-700 border-slate-200' };
}

export function AppLayout({
  activePage,
  onNavigate,
  location,
  dataMode,
  effectiveDataMode,
  onChangeMode,
  onRefresh,
  isOnline,
  lastSyncUtc,
  canInstall,
  isStandalone,
  onInstall,
  swUpdateAvailable,
  onApplySwUpdate,
  children,
}: AppLayoutProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const modePill = getModePill(dataMode, effectiveDataMode);
  const isMoreTabActive = MORE_MENU_ITEMS.includes(activePage);

  return (
    <div className="min-h-screen flex app-surface text-[#0F172A] overflow-x-hidden">
      {/* Desktop Light Editorial Navigation Rail */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#F1F5F3] border-r border-slate-200/80">
        <div className="flex flex-col h-full">
          <div className="px-5 py-5 border-b border-slate-200/75">
            <div className="flex items-center gap-3">
              <VayuNetraLogo className="w-9 h-9 rounded-xl shadow-sm shrink-0" />
              <div className="min-w-0">
                <h1 className="text-base font-bold text-[#0F172A] tracking-tight">VayuNetra</h1>
                <p className="text-[11px] font-medium text-[#475569] truncate">
                  Environmental Intelligence
                </p>
              </div>
            </div>
          </div>

          <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto" aria-label="Sidebar Navigation">
            {NAV_GROUPS.map((group) => (
              <div key={group} className="space-y-1">
                <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#64748B]">
                  {group}
                </div>
                {NAV_ITEMS.filter((item) => item.group === group).map((item) => {
                  const Icon = item.icon;
                  const active = activePage === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => onNavigate(item.id)}
                      className={`w-full min-h-[42px] flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] transition-colors ${
                        active
                          ? 'bg-teal-700/10 text-[#115E59] font-semibold'
                          : 'text-[#475569] font-medium hover:bg-white/75 hover:text-[#0F172A]'
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#0F766E]' : 'text-slate-500'}`} />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>

          {canInstall && !isStandalone && (
            <div className="px-3 pb-2">
              <button
                onClick={() => void onInstall()}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] transition shadow-sm"
              >
                <Download className="w-4 h-4" />
                Install VayuNetra
              </button>
            </div>
          )}

          <div className="p-3.5 m-3 rounded-2xl bg-white border border-slate-200/85 shadow-sm text-xs space-y-1">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
              Target Region
            </div>
            <div className="font-semibold text-[#0F172A] truncate">{location.name}</div>
            <div className="font-mono tabular-nums text-[11px] text-[#0F766E]">
              {location.latitude.toFixed(4)}°N, {location.longitude.toFixed(4)}°E
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top App Bar */}
        <header className="sticky top-0 z-30 safe-top bg-[#F6F8F7]/90 backdrop-blur-md border-b border-slate-200/80 px-3 sm:px-6 py-2.5">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
            {/* Brand + Location */}
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                onClick={() => onNavigate('dashboard')}
                className="lg:hidden flex items-center gap-2.5 min-h-[44px] pr-1 text-left"
                aria-label="VayuNetra Home"
              >
                <VayuNetraLogo className="w-9 h-9 rounded-xl shrink-0 shadow-sm" />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#0F172A] leading-tight">VayuNetra</div>
                  <div className="text-[11px] text-[#475569] truncate max-w-[135px] sm:max-w-xs flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-[#0F766E] shrink-0" />
                    <span className="truncate">{location.name.split(',')[0]}</span>
                  </div>
                </div>
              </button>

              <div className="hidden lg:flex items-center gap-2 text-sm">
                <MapPin className="w-4 h-4 text-[#0F766E] shrink-0" />
                <span className="font-semibold text-[#0F172A] truncate max-w-md">
                  {location.name}
                </span>
              </div>
            </div>

            {/* Right Controls */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <span
                className={`px-2.5 py-0.5 text-[10px] sm:text-xs font-semibold rounded-full border ${modePill.cls}`}
              >
                {modePill.label}
              </span>

              <div className="hidden md:flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs shadow-sm">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#0F766E]" />
                <select
                  value={dataMode}
                  onChange={(e) => onChangeMode(e.target.value as RequestedMode)}
                  className="bg-transparent font-medium text-[#0F172A] focus:outline-none cursor-pointer"
                  aria-label="Data Mode"
                >
                  <option value="auto">Auto (Real + Fallback)</option>
                  <option value="real">Real Only</option>
                  <option value="synthetic">Synthetic Demo</option>
                </select>
              </div>

              <button
                onClick={() => onNavigate('pnecare')}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[#475569] hover:bg-slate-200/60 hover:text-[#0F172A] transition relative"
                aria-label="Respiratory Alerts"
                title="PneCare Alerts"
              >
                <Bell className="w-4 h-4" />
              </button>

              <button
                onClick={() => onNavigate('settings')}
                className="lg:hidden min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[#475569] hover:bg-slate-200/60 hover:text-[#0F172A] transition"
                aria-label="Settings"
                title="Settings"
              >
                <Settings className="w-4 h-4" />
              </button>

              <button
                onClick={onRefresh}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] transition shadow-sm"
                aria-label="Refresh data"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Refresh</span>
              </button>
            </div>
          </div>

          {/* Subtle Offline Banner */}
          {!isOnline && (
            <div className="max-w-7xl mx-auto mt-2 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] px-3 py-2 text-xs text-[#B45309] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <WifiOff className="w-4 h-4 shrink-0" />
                <span>
                  Offline mode: cached app shell loaded. Live readings require connectivity.
                  {lastSyncUtc ? (
                    <span className="font-mono"> Last sync: {formatUtcToLocal(lastSyncUtc)}.</span>
                  ) : null}
                </span>
              </div>
            </div>
          )}

          {/* Service Worker Update Ready Banner */}
          {swUpdateAvailable && (
            <div className="max-w-7xl mx-auto mt-2 rounded-xl bg-[#F0FDFA] border border-[#99F6E4] px-3 py-2 text-xs text-[#0F766E] flex items-center justify-between gap-2">
              <span className="font-medium">A newer version of VayuNetra is ready.</span>
              <button
                onClick={onApplySwUpdate}
                className="px-3 py-1 rounded-lg bg-[#0F766E] text-white font-semibold hover:bg-[#115E59] transition"
              >
                Update Now
              </button>
            </div>
          )}
        </header>

        {/* Scrollable Page Content */}
        <main className="flex-1 px-3.5 py-4 sm:p-6 lg:p-8 pb-24 lg:pb-8 max-w-7xl w-full mx-auto space-y-5">
          {children}
        </main>
      </div>

      {/* Android-Style Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Primary mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 safe-bottom bg-white/90 backdrop-blur-md border-t border-slate-200/90"
      >
        <div className="grid grid-cols-5 h-16 max-w-lg mx-auto">
          {PRIMARY_MOBILE_TABS.map((tabId) => {
            const item = NAV_ITEMS.find((n) => n.id === tabId)!;
            const Icon = item.icon;
            const active = activePage === tabId;
            return (
              <button
                key={tabId}
                onClick={() => {
                  onNavigate(tabId);
                  setMoreOpen(false);
                }}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-1 text-[11px] transition-colors ${
                  active
                    ? 'text-[#0F766E] font-semibold'
                    : 'text-[#64748B] font-medium hover:text-[#0F172A]'
                }`}
              >
                <span
                  className={`px-3 py-0.5 rounded-full transition-colors ${
                    active ? 'bg-teal-700/10' : ''
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </span>
                <span className="truncate max-w-[64px]">{item.shortLabel}</span>
              </button>
            );
          })}

          <button
            onClick={() => setMoreOpen((v) => !v)}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-1 text-[11px] transition-colors ${
              moreOpen || isMoreTabActive
                ? 'text-[#0F766E] font-semibold'
                : 'text-[#64748B] font-medium hover:text-[#0F172A]'
            }`}
            aria-expanded={moreOpen}
          >
            <span
              className={`px-3 py-0.5 rounded-full transition-colors ${
                moreOpen || isMoreTabActive ? 'bg-teal-700/10' : ''
              }`}
            >
              <MoreHorizontal className="w-5 h-5" />
            </span>
            <span>More</span>
          </button>
        </div>
      </nav>

      {/* Mobile "More" Bottom Sheet */}
      {moreOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end">
          <div
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-sm"
            onClick={() => setMoreOpen(false)}
          />
          <div className="relative z-10 rounded-t-3xl bg-white border-t border-slate-200 p-5 pb-8 safe-bottom space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">More Modules & Tools</h2>
                <p className="text-xs text-[#64748B]">VayuNetra Environmental Intelligence</p>
              </div>
              <button
                onClick={() => setMoreOpen(false)}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[#475569] hover:bg-slate-100"
                aria-label="Close more menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {MORE_MENU_ITEMS.map((id) => {
                const item = NAV_ITEMS.find((n) => n.id === id)!;
                const Icon = item.icon;
                const active = activePage === id;
                return (
                  <button
                    key={id}
                    onClick={() => {
                      onNavigate(id);
                      setMoreOpen(false);
                    }}
                    className={`min-h-[52px] flex items-center gap-3 px-3.5 py-3 rounded-2xl border text-left text-sm font-semibold transition ${
                      active
                        ? 'bg-teal-700/10 border-teal-700/30 text-[#115E59]'
                        : 'bg-slate-50 border-slate-200 text-[#0F172A] hover:bg-slate-100'
                    }`}
                  >
                    <Icon className={`w-5 h-5 shrink-0 ${active ? 'text-[#0F766E]' : 'text-slate-600'}`} />
                    <span className="truncate">{item.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            {/* Quick Data Mode Selector on Mobile */}
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-[#475569]">Data Source Mode</span>
              <select
                value={dataMode}
                onChange={(e) => onChangeMode(e.target.value as RequestedMode)}
                className="min-h-[44px] rounded-xl bg-white border border-slate-200 px-3 text-xs font-semibold text-[#0F172A]"
              >
                <option value="auto">Auto (Real + Fallback)</option>
                <option value="real">Real Only</option>
                <option value="synthetic">Synthetic Demo</option>
              </select>
            </div>

            {canInstall && !isStandalone && (
              <button
                onClick={() => {
                  setMoreOpen(false);
                  void onInstall();
                }}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#115E59] shadow-sm transition"
              >
                <Download className="w-4 h-4" />
                Install VayuNetra App
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
