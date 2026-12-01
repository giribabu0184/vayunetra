import { useState, type ReactNode } from 'react';
import {
  Activity,
  Brain,
  Cpu,
  HeartPulse,
  LayoutDashboard,
  MapPin,
  Menu,
  Navigation,
  RefreshCw,
  Settings,
  SlidersHorizontal,
  Wind,
  X,
} from 'lucide-react';
import type { LocationConfig, RequestedMode } from '../types/api';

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
  onChangeMode: (mode: RequestedMode) => void;
  onRefresh: () => void;
  children: ReactNode;
}

const NAV_ITEMS: Array<{ id: PageId; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'live-aq', label: 'Live Air Quality', icon: Wind },
  { id: 'prediction', label: 'AI Prediction', icon: Brain },
  { id: 'pnecare', label: 'PneCare Health', icon: HeartPulse },
  { id: 'routes', label: 'Smart Routes', icon: Navigation },
  { id: 'sensors', label: 'Sensor Validation', icon: Cpu },
  { id: 'models', label: 'Model Insights', icon: Activity },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function AppLayout({
  activePage,
  onNavigate,
  location,
  dataMode,
  onChangeMode,
  onRefresh,
  children,
}: AppLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navContent = (
    <div className="flex flex-col h-full">
      <div className="px-5 py-6 border-b border-emerald-900/20">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-400 to-emerald-600 flex items-center justify-center shadow-sm">
            <Wind className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white tracking-tight">VayuNetra</h1>
            <p className="text-[11px] text-emerald-200/80">Living Atmosphere AI</p>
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
              onClick={() => {
                onNavigate(item.id);
                setMobileOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                active
                  ? 'bg-white/15 text-white shadow-sm'
                  : 'text-emerald-100/75 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 m-3 rounded-xl bg-white/10 text-emerald-100 text-xs space-y-1">
        <div className="font-semibold text-white">Target Region</div>
        <div className="truncate">{location.name}</div>
        <div className="text-[11px] text-emerald-200/80">
          {location.latitude.toFixed(4)}°N, {location.longitude.toFixed(4)}°E
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-gradient-to-b from-forest-900 via-forest-800 to-forest-900">
        {navContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-64 max-w-xs bg-forest-900 flex flex-col z-10">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-3 p-1.5 rounded-lg text-emerald-100 hover:bg-white/10"
              aria-label="Close menu"
            >
              <X className="w-5 h-5" />
            </button>
            {navContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 py-3">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100"
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-2 text-sm">
                <MapPin className="w-4 h-4 text-teal-600 shrink-0" />
                <span className="font-semibold text-slate-800 truncate max-w-[200px] sm:max-w-xs">
                  {location.name}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="hidden sm:flex items-center gap-1.5 bg-slate-100 rounded-xl px-2.5 py-1.5 text-xs">
                <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
                <span className="text-slate-500 font-medium">Mode:</span>
                <select
                  value={dataMode}
                  onChange={(e) => onChangeMode(e.target.value as RequestedMode)}
                  className="bg-transparent font-semibold text-slate-800 focus:outline-none cursor-pointer"
                >
                  <option value="auto">Auto (Real + Fallback)</option>
                  <option value="real">Real Only</option>
                  <option value="synthetic">Synthetic Demo</option>
                </select>
              </div>

              <button
                onClick={onRefresh}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-forest-800 text-white text-xs font-semibold hover:bg-forest-700 transition shadow-sm"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {children}
        </main>
      </div>
    </div>
  );
}
