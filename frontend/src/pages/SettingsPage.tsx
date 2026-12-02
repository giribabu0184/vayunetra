import { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Info,
  MapPin,
  Server,
  Settings as SettingsIcon,
  Share,
  Smartphone,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { VayuNetraLogo } from '../components/VayuNetraLogo';
import { useAsyncData } from '../hooks/useAsyncData';
import type { InstallOutcome } from '../hooks/usePwaInstall';
import { vayunetraApi } from '../services/apiClient';
import type { LocationConfig, RequestedMode } from '../types/api';
import { formatUtcToLocal } from '../utils/formatters';

interface SettingsPageProps {
  location: LocationConfig;
  onChangeLocation: (loc: LocationConfig) => void;
  mode: RequestedMode;
  onChangeMode: (mode: RequestedMode) => void;
  refreshKey: number;
  autoRefreshMinutes: number;
  onChangeAutoRefreshMinutes: (minutes: number) => void;
  onRefreshNow: () => void;
  pwaInstall: {
    canInstall: boolean;
    isStandalone: boolean;
    isIosSafari: boolean;
    lastOutcome: InstallOutcome | null;
    promptInstall: () => Promise<InstallOutcome>;
  };
  isOnline: boolean;
  lastSyncUtc: string | null;
}

const PRESET_LOCATIONS: LocationConfig[] = [
  {
    name: 'Gudlavalleru Centre, Andhra Pradesh, India',
    latitude: 16.35,
    longitude: 81.05,
  },
  {
    name: 'Vijayawada, Andhra Pradesh, India',
    latitude: 16.5062,
    longitude: 80.648,
  },
  {
    name: 'Machilipatnam, Andhra Pradesh, India',
    latitude: 16.1875,
    longitude: 81.1389,
  },
  {
    name: 'Visakhapatnam, Andhra Pradesh, India',
    latitude: 17.6868,
    longitude: 83.2185,
  },
];

export function SettingsPage({
  location,
  onChangeLocation,
  mode,
  onChangeMode,
  refreshKey,
  autoRefreshMinutes,
  onChangeAutoRefreshMinutes,
  onRefreshNow,
  pwaInstall,
  isOnline,
  lastSyncUtc,
}: SettingsPageProps) {
  const { data: health } = useAsyncData(() => vayunetraApi.getHealth(), [refreshKey]);

  const [name, setName] = useState(location.name);
  const [lat, setLat] = useState(location.latitude);
  const [lon, setLon] = useState(location.longitude);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [installMsg, setInstallMsg] = useState<string | null>(null);

  const handleApplyLocation = (e: React.FormEvent) => {
    e.preventDefault();
    onChangeLocation({ name, latitude: lat, longitude: lon });
    setSavedMsg(`Active target location updated to ${name} (${lat}, ${lon}).`);
  };

  const handleInstallClick = async () => {
    const outcome = await pwaInstall.promptInstall();
    if (outcome === 'accepted') {
      setInstallMsg('Installation accepted! VayuNetra is being added to your device.');
    } else if (outcome === 'dismissed') {
      setInstallMsg('Installation dismissed. You can install anytime from this menu or Chrome menu.');
    } else {
      setInstallMsg('Native install prompt unavailable in this browser session. Use Chrome menu > Add to Home screen.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#F0FDFA] border border-[#99F6E4] text-[#0F766E] flex items-center justify-center shrink-0 mt-0.5">
          <SettingsIcon className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#0F172A] tracking-tight">
            App Settings, PWA Install & System Status
          </h2>
          <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
            Configure monitoring coordinates, data source mode, mobile app installation, and API status.
          </p>
        </div>
      </div>

      {/* Install App & About VayuNetra */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="surface-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-base font-semibold text-[#0F172A] flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-[#0F766E]" />
              Install VayuNetra Mobile App
            </h3>
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                pwaInstall.isStandalone
                  ? 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]'
                  : pwaInstall.canInstall
                  ? 'bg-[#F0FDFA] text-[#0F766E] border-[#99F6E4]'
                  : 'bg-slate-50 text-[#475569] border-slate-200'
              }`}
            >
              {pwaInstall.isStandalone
                ? 'Installed (Standalone)'
                : pwaInstall.canInstall
                ? 'Ready to Install'
                : 'Browser Mode'}
            </span>
          </div>

          {pwaInstall.isStandalone ? (
            <p className="text-xs text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] rounded-xl p-3">
              You are running VayuNetra in installed standalone app mode.
            </p>
          ) : (
            <div className="space-y-3 text-xs text-[#475569]">
              {pwaInstall.canInstall && (
                <button
                  type="button"
                  onClick={() => void handleInstallClick()}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] transition shadow-sm"
                >
                  <Download className="w-4 h-4" />
                  Install VayuNetra on Android
                </button>
              )}

              <div className="rounded-xl bg-slate-50/90 border border-slate-200/80 p-3 space-y-1">
                <div className="font-semibold text-[#0F172A]">Android (Google Chrome)</div>
                <p>
                  Tap the <strong className="text-[#0F172A]">Install VayuNetra</strong> button when prompted, or open Chrome&apos;s{' '}
                  <strong className="text-[#0F172A]">⋮</strong> menu →{' '}
                  <strong className="text-[#0F172A]">Add to Home screen / Install app</strong>.
                </p>
              </div>

              <div className="rounded-xl bg-slate-50/90 border border-slate-200/80 p-3 space-y-1">
                <div className="font-semibold text-[#0F172A] flex items-center gap-1.5">
                  <Share className="w-3.5 h-3.5 text-[#0F766E]" />
                  iOS (Safari)
                </div>
                <p>
                  Tap the <strong className="text-[#0F172A]">Share</strong> icon in Safari&apos;s toolbar and choose{' '}
                  <strong className="text-[#0F172A]">Add to Home Screen</strong>.
                </p>
              </div>

              {installMsg && <p className="text-xs font-medium text-[#0F766E]">{installMsg}</p>}
            </div>
          )}
        </div>

        <div className="surface-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-3">
            <VayuNetraLogo className="w-11 h-11 rounded-xl shrink-0 shadow-sm" />
            <div>
              <h3 className="text-base font-bold text-[#0F172A]">About VayuNetra</h3>
              <p className="text-xs text-[#64748B]">
                Intelligent Air Quality Monitoring & Prediction
              </p>
            </div>
          </div>

          <p className="text-xs text-[#475569] leading-relaxed">
            VayuNetra combines regional air-quality station telemetry (OpenAQ), meteorological
            observations (Open-Meteo / NASA POWER), ML forecasting (Random Forest, XGBoost,
            Spatial-Temporal LSTM) with 90% split conformal intervals, CPCB Indian AQI, PneCare
            preventive alerts, OSRM low-exposure routing, and low-cost sensor validation.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl bg-slate-50/90 border border-slate-200/80 p-3 flex items-center gap-2.5">
              {isOnline ? (
                <Wifi className="w-4 h-4 text-[#15803D] shrink-0" />
              ) : (
                <WifiOff className="w-4 h-4 text-[#B45309] shrink-0" />
              )}
              <div>
                <div className="text-[#64748B]">Network</div>
                <div className="font-semibold text-[#0F172A]">
                  {isOnline ? 'Online' : 'Offline (Shell Only)'}
                </div>
              </div>
            </div>
            <div className="rounded-xl bg-slate-50/90 border border-slate-200/80 p-3 flex items-center gap-2.5">
              <Info className="w-4 h-4 text-[#0F766E] shrink-0" />
              <div>
                <div className="text-[#64748B]">Last Live Sync</div>
                <div className="font-mono tabular-nums font-semibold text-[#0F172A]">
                  {lastSyncUtc ? formatUtcToLocal(lastSyncUtc) : 'Not synced yet'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Location Configuration & Backend Health */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form onSubmit={handleApplyLocation} className="surface-card rounded-2xl p-5 space-y-4">
          <h3 className="text-base font-semibold text-[#0F172A] flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#0F766E]" />
            Target Monitoring Coordinates
          </h3>

          <div className="flex flex-wrap gap-2">
            {PRESET_LOCATIONS.map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() => {
                  setName(preset.name);
                  setLat(preset.latitude);
                  setLon(preset.longitude);
                  onChangeLocation(preset);
                  setSavedMsg(`Switched target to ${preset.name}.`);
                }}
                className="min-h-[44px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-[#334155] hover:bg-[#F0FDFA] hover:border-teal-300 hover:text-[#0F766E] transition"
              >
                {preset.name.split(',')[0]}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Location Label</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 py-2 text-base sm:text-sm text-[#0F172A] bg-white focus:outline-none focus:border-[#0F766E]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">Latitude</label>
              <input
                type="number"
                step="0.0001"
                min={-90}
                max={90}
                value={lat}
                onChange={(e) => setLat(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 py-2 text-base sm:text-sm font-mono tabular-nums text-[#0F172A] bg-white focus:outline-none focus:border-[#0F766E]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">Longitude</label>
              <input
                type="number"
                step="0.0001"
                min={-180}
                max={180}
                value={lon}
                onChange={(e) => setLon(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 py-2 text-base sm:text-sm font-mono tabular-nums text-[#0F172A] bg-white focus:outline-none focus:border-[#0F766E]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Data Mode Preference</label>
            <select
              value={mode}
              onChange={(e) => onChangeMode(e.target.value as RequestedMode)}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 py-2 text-base sm:text-sm bg-white text-[#0F172A] focus:outline-none focus:border-[#0F766E]"
            >
              <option value="auto">Auto (Live External APIs + Explicit Fallback)</option>
              <option value="real">Real Only (Strict External Sources)</option>
              <option value="synthetic">Synthetic Demonstration Mode</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Auto-Refresh Interval</label>
            <select
              value={autoRefreshMinutes}
              onChange={(e) => onChangeAutoRefreshMinutes(Number(e.target.value))}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 py-2 text-base sm:text-sm bg-white text-[#0F172A] focus:outline-none focus:border-[#0F766E]"
            >
              <option value={0}>Manual Refresh Only</option>
              <option value={5}>Every 5 Minutes (when online)</option>
              <option value={15}>Every 15 Minutes (when online)</option>
            </select>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] transition shadow-sm"
            >
              Apply Coordinates
            </button>
            <button
              type="button"
              onClick={onRefreshNow}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 bg-white text-[#334155] text-xs font-semibold hover:bg-slate-50 transition"
            >
              Refresh Data Now
            </button>
          </div>

          {savedMsg && (
            <p className="text-xs text-[#0F766E] font-medium flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> {savedMsg}
            </p>
          )}
        </form>

        <div className="surface-card rounded-2xl p-5 space-y-4">
          <h3 className="text-base font-semibold text-[#0F172A] flex items-center gap-2">
            <Server className="w-4 h-4 text-[#0F766E]" />
            Backend & API Configuration Status
          </h3>

          {health ? (
            <div className="space-y-2.5 text-xs">
              <div className="flex flex-wrap justify-between gap-2 rounded-xl bg-slate-50/90 border border-slate-200/80 p-3">
                <span className="text-[#475569]">API Endpoint</span>
                <span className="font-mono text-[#0F172A] break-all">{vayunetraApi.getApiBaseUrl()}</span>
              </div>
              <div className="flex justify-between rounded-xl bg-slate-50/90 border border-slate-200/80 p-3">
                <span className="text-[#475569]">Database</span>
                <span className={`font-semibold ${health.database_connected ? 'text-[#15803D]' : 'text-[#B91C1C]'}`}>
                  {health.database_connected ? 'Connected' : 'Disconnected'}
                </span>
              </div>
              <div className="flex justify-between rounded-xl bg-slate-50/90 border border-slate-200/80 p-3">
                <span className="text-[#475569]">ML Artifact Registry</span>
                <span className={`font-semibold ${health.models_ready ? 'text-[#15803D]' : 'text-[#B45309]'}`}>
                  {health.models_ready ? 'Ready' : 'Not Trained'}
                </span>
              </div>

              <div className="pt-2 font-semibold text-[#334155]">External Services</div>
              <pre className="rounded-xl bg-slate-50 border border-slate-200 text-[#0F172A] font-mono p-3.5 overflow-x-auto text-[11px] leading-relaxed">
                {JSON.stringify(health.external_services, null, 2)}
              </pre>
            </div>
          ) : (
            <p className="text-xs text-[#64748B]">Fetching backend health status...</p>
          )}
        </div>
      </div>
    </div>
  );
}
