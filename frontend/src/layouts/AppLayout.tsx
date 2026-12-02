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

const NAV_ITEMS: Array<{ id: PageId; label: string; shortLabel: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Dashboard', icon: LayoutDashboard },
  { id: 'live-aq', label: 'Live Air Quality', shortLabel: 'Live AQ', icon: Wind },
  { id: 'prediction', label: 'AI Prediction', shortLabel: 'Forecast', icon: Brain },
  { id: 'pnecare', label: 'PneCare Health', shortLabel: 'PneCare', icon: HeartPulse },
  { id: 'routes', label: 'Smart Routes', shortLabel: 'Routes', icon: Navigation },
  { id: 'sensors', label: 'Sensor Validation', shortLabel: 'Sensors', icon: Cpu },
  { id: 'models', label: 'Model Insights', shortLabel: 'Models', icon: Activity },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
];

const PRIMARY_MOBILE_TABS: PageId[] = ['dashboard', 'live-aq', 'prediction', 'pnecare'];
const MORE_MENU_ITEMS: PageId[] = ['routes', 'sensors', 'models', 'settings'];

function getModePill(mode: RequestedMode, effective?: DataMode): { label: string; cls: string } {
  const shown = mode === 'synthetic' ? 'SYNTHETIC' : mode === 'real' ? 'REAL' : effective || 'AUTO';
  if (shown === 'REAL') {
    return { label: 'REAL', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40' };
  }
  if (shown === 'MIXED') {
    return { label: 'MIXED', cls: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/40' };
  }
  if (shown === 'SYNTHETIC') {
    return { label: 'SYNTHETIC', cls: 'bg-amber-500/20 text-amber-200 border-amber-400/40' };
  }
  return { label: 'AUTO', cls: 'bg-slate-700/80 text-slate-200 border-slate-600' };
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
    <div className="min-h-screen flex app-surface overflow-x-hidden">
      {/* Desktop Sidebar (Preserved & Styled for VayuNetra Branding) */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-slate-950 border-r border-slate-800/80">
        <div className="flex flex-col h-full">
          <div className="px-5 py-6 border-b border-slate-800/80">
            <div className="flex items-center gap-3">
              <VayuNetraLogo className="w-10 h-10 rounded-xl shadow-md shrink-0" />
              <div className="min-w-0">
                <h1 className="text-lg font-bold text-white tracking-tight">VayuNetra</h1>
                <p className="text-[11px] text-cyan-300/85 truncate">
                  Intelligent Air Quality AI
                </p>
              </div>
            </div>
          </div>

          <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activePage === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onNavigate(item.id)}
                  className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    active
                      ? 'bg-gradient-to-r from-emerald-500/20 to-cyan-500/15 text-white border border-emerald-500/30 shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-emerald-400' : ''}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {canInstall && !isStandalone && (
            <div className="px-3 pb-2">
              <button
                onClick={() => void onInstall()}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 text-xs font-bold hover:brightness-110 transition shadow"
              >
                <Download className="w-4 h-4" />
                Install VayuNetra
              </button>
            </div>
          )}

          <div className="p-4 m-3 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 text-xs space-y-1">
            <div className="font-semibold text-white">Target Region</div>
            <div className="truncate">{location.name}</div>
            <div className="text-[11px] text-cyan-300/80">
              {location.latitude.toFixed(4)}°N, {location.longitude.toFixed(4)}°E
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top App Bar (Compact Native Android Header on Mobile, Full Toolbar on Desktop) */}
        <header className="sticky top-0 z-30 safe-top bg-slate-900/95 backdrop-blur-md border-b border-slate-800 px-3 sm:px-6 py-2.5">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
            {/* Brand + Location */}
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                onClick={() => onNavigate('dashboard')}
                className="lg:hidden flex items-center gap-2.5 min-h-[44px] pr-1 text-left"
                aria-label="VayuNetra Home"
              >
                <VayuNetraLogo className="w-9 h-9 rounded-xl shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white leading-tight">VayuNetra</div>
                  <div className="text-[11px] text-slate-300 truncate max-w-[130px] sm:max-w-xs flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-emerald-400 shrink-0" />
                    <span className="truncate">{location.name.split(',')[0]}</span>
                  </div>
                </div>
              </button>

              <div className="hidden lg:flex items-center gap-2 text-sm">
                <MapPin className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="font-semibold text-slate-100 truncate max-w-md">
                  {location.name}
                </span>
              </div>
            </div>

            {/* Right Controls */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              <span
                className={`px-2 py-0.5 text-[10px] sm:text-xs font-bold rounded-full border ${modePill.cls}`}
              >
                {modePill.label}
              </span>

              <div className="hidden md:flex items-center gap-1.5 bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs">
                <SlidersHorizontal className="w-3.5 h-3.5 text-cyan-400" />
                <select
                  value={dataMode}
                  onChange={(e) => onChangeMode(e.target.value as RequestedMode)}
                  className="bg-transparent font-semibold text-slate-100 focus:outline-none cursor-pointer"
                  aria-label="Data Mode"
                >
                  <option value="auto" className="text-slate-900">Auto (Real + Fallback)</option>
                  <option value="real" className="text-slate-900">Real Only</option>
                  <option value="synthetic" className="text-slate-900">Synthetic Demo</option>
                </select>
              </div>

              <button
                onClick={() => onNavigate('pnecare')}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-200 hover:bg-slate-800 transition relative"
                aria-label="Respiratory Alerts"
                title="PneCare Alerts"
              >
                <Bell className="w-4 h-4 text-cyan-300" />
              </button>

              <button
                onClick={() => onNavigate('settings')}
                className="lg:hidden min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-200 hover:bg-slate-800 transition"
                aria-label="Settings"
                title="Settings"
              >
                <Settings className="w-4 h-4 text-slate-300" />
              </button>

              <button
                onClick={onRefresh}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold hover:bg-emerald-400 transition shadow-sm"
                aria-label="Refresh data"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Refresh</span>
              </button>
            </div>
          </div>

          {/* Subtle Offline Banner */}
          {!isOnline && (
            <div className="max-w-7xl mx-auto mt-2 rounded-xl bg-amber-500/15 border border-amber-400/40 px-3 py-2 text-xs text-amber-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <WifiOff className="w-4 h-4 shrink-0 text-amber-300" />
                <span>
                  Offline mode: cached app shell loaded. Live air-quality readings require network connectivity.
                  {lastSyncUtc ? ` Last sync: ${formatUtcToLocal(lastSyncUtc)}.` : ''}
                </span>
              </div>
            </div>
          )}

          {/* Service Worker Update Ready Banner */}
          {swUpdateAvailable && (
            <div className="max-w-7xl mx-auto mt-2 rounded-xl bg-cyan-500/15 border border-cyan-400/40 px-3 py-2 text-xs text-cyan-100 flex items-center justify-between gap-2">
              <span>A newer version of VayuNetra is ready.</span>
              <button
                onClick={onApplySwUpdate}
                className="px-3 py-1 rounded-lg bg-cyan-400 text-slate-950 font-bold hover:bg-cyan-300 transition"
              >
                Update Now
              </button>
            </div>
          )}
        </header>

        {/* Scrollable Page Content (extra bottom padding on mobile for fixed Bottom Nav) */}
        <main className="flex-1 px-3.5 py-4 sm:p-6 lg:p-8 pb-24 lg:pb-8 max-w-7xl w-full mx-auto space-y-5">
          {children}
        </main>
      </div>

      {/* Android-Style Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Primary mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 safe-bottom bg-slate-950/95 backdrop-blur-lg border-t border-slate-800/90"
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
                className={`min-h-[44px] flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                  active ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span
                  className={`px-3 py-0.5 rounded-full transition-colors ${
                    active ? 'bg-emerald-500/20' : ''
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
            className={`min-h-[44px] flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
              moreOpen || isMoreTabActive ? 'text-cyan-400' : 'text-slate-400 hover:text-slate-200'
            }`}
            aria-expanded={moreOpen}
          >
            <span
              className={`px-3 py-0.5 rounded-full transition-colors ${
                moreOpen || isMoreTabActive ? 'bg-cyan-500/20' : ''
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
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm"
            onClick={() => setMoreOpen(false)}
          />
          <div className="relative z-10 rounded-t-3xl bg-slate-900 border-t border-slate-700 p-5 pb-8 safe-bottom space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-white">More Modules & Tools</h2>
                <p className="text-xs text-slate-400">VayuNetra Intelligent Air Quality</p>
              </div>
              <button
                onClick={() => setMoreOpen(false)}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-300 hover:bg-slate-800"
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
                        ? 'bg-emerald-500/20 border-emerald-400/50 text-white'
                        : 'bg-slate-800/80 border-slate-700 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-5 h-5 text-cyan-400 shrink-0" />
                    <span className="truncate">{item.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            {/* Quick Data Mode Selector on Mobile */}
            <div className="rounded-2xl bg-slate-800/70 border border-slate-700 p-3 flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-slate-300">Data Source Mode</span>
              <select
                value={dataMode}
                onChange={(e) => onChangeMode(e.target.value as RequestedMode)}
                className="min-h-[44px] rounded-xl bg-slate-900 border border-slate-700 px-3 text-xs font-semibold text-white"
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
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 text-sm font-bold shadow"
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
