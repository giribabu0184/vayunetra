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
    <div className="space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
          <SettingsIcon className="w-6 h-6 text-cyan-400" />
          App Settings, PWA Install & System Status
        </h2>
        <p className="text-xs sm:text-sm text-slate-300 mt-1">
          Configure monitoring coordinates, data source mode, mobile app installation, and API status.
        </p>
      </div>

      {/* Install App & About VayuNetra */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-teal-600" />
              Install VayuNetra Mobile App
            </h3>
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                pwaInstall.isStandalone
                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                  : pwaInstall.canInstall
                  ? 'bg-cyan-100 text-cyan-800 border-cyan-300'
                  : 'bg-slate-100 text-slate-700 border-slate-300'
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
            <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
              You are running VayuNetra in installed standalone app mode.
            </p>
          ) : (
            <div className="space-y-3 text-xs text-slate-600">
              {pwaInstall.canInstall && (
                <button
                  type="button"
                  onClick={() => void handleInstallClick()}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 text-xs font-bold hover:brightness-105 transition shadow-sm"
                >
                  <Download className="w-4 h-4" />
                  Install VayuNetra on Android
                </button>
              )}

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5">
                <div className="font-semibold text-slate-800">Android (Google Chrome)</div>
                <p>
                  Tap the <strong>Install VayuNetra</strong> button when prompted, or open Chrome&apos;s{' '}
                  <strong>⋮</strong> menu → <strong>Add to Home screen / Install app</strong>.
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5">
                <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                  <Share className="w-3.5 h-3.5 text-teal-600" />
                  iOS (Safari)
                </div>
                <p>
                  Tap the <strong>Share</strong> icon in Safari&apos;s toolbar and choose{' '}
                  <strong>Add to Home Screen</strong>.
                </p>
              </div>

              {installMsg && <p className="text-xs font-medium text-teal-700">{installMsg}</p>}
            </div>
          )}
        </div>

        <div className="glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-3">
            <VayuNetraLogo className="w-11 h-11 rounded-xl shrink-0" />
            <div>
              <h3 className="text-base font-bold text-slate-900">About VayuNetra</h3>
              <p className="text-xs text-slate-500">
                Intelligent Air Quality Monitoring & Prediction
              </p>
            </div>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            VayuNetra combines regional air-quality station telemetry (OpenAQ), meteorological
            observations (Open-Meteo / NASA POWER), ML forecasting (Random Forest, XGBoost,
            Spatial-Temporal LSTM) with 90% split conformal intervals, CPCB Indian AQI, PneCare
            preventive alerts, OSRM low-exposure routing, and low-cost sensor validation.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex items-center gap-2">
              {isOnline ? (
                <Wifi className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <WifiOff className="w-4 h-4 text-amber-600 shrink-0" />
              )}
              <div>
                <div className="text-slate-500">Network</div>
                <div className="font-semibold text-slate-900">
                  {isOnline ? 'Online' : 'Offline (Shell Only)'}
                </div>
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex items-center gap-2">
              <Info className="w-4 h-4 text-teal-600 shrink-0" />
              <div>
                <div className="text-slate-500">Last Live Sync</div>
                <div className="font-semibold text-slate-900">
                  {lastSyncUtc ? formatUtcToLocal(lastSyncUtc) : 'Not synced yet'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Location Configuration & Backend Health */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleApplyLocation} className="glass-card rounded-2xl p-5 space-y-4">
          <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <MapPin className="w-4 h-4 text-teal-600" />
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
                className="min-h-[44px] px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700 hover:bg-teal-50 hover:border-teal-300 transition"
              >
                {preset.name.split(',')[0]}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs text-slate-500 mb-1">Location Label</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 py-2 text-base sm:text-sm text-slate-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-500 mb-1">Latitude</label>
              <input
                type="number"
                step="0.0001"
                min={-90}
                max={90}
                value={lat}
                onChange={(e) => setLat(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 py-2 text-base sm:text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Longitude</label>
              <input
                type="number"
                step="0.0001"
                min={-180}
                max={180}
                value={lon}
                onChange={(e) => setLon(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 py-2 text-base sm:text-sm text-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-500 mb-1">Data Mode Preference</label>
            <select
              value={mode}
              onChange={(e) => onChangeMode(e.target.value as RequestedMode)}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 py-2 text-base sm:text-sm bg-white text-slate-900"
            >
              <option value="auto">Auto (Live External APIs + Explicit Fallback)</option>
              <option value="real">Real Only (Strict External Sources)</option>
              <option value="synthetic">Synthetic Demonstration Mode</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-500 mb-1">Auto-Refresh Interval</label>
            <select
              value={autoRefreshMinutes}
              onChange={(e) => onChangeAutoRefreshMinutes(Number(e.target.value))}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 py-2 text-base sm:text-sm bg-white text-slate-900"
            >
              <option value={0}>Manual Refresh Only</option>
              <option value={5}>Every 5 Minutes (when online)</option>
              <option value={15}>Every 15 Minutes (when online)</option>
            </select>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2 rounded-xl bg-forest-800 text-white text-xs font-semibold hover:bg-forest-700 transition"
            >
              Apply Coordinates
            </button>
            <button
              type="button"
              onClick={onRefreshNow}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 transition"
            >
              Refresh Data Now
            </button>
          </div>

          {savedMsg && (
            <p className="text-xs text-teal-700 font-medium flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> {savedMsg}
            </p>
          )}
        </form>

        <div className="glass-card rounded-2xl p-5 space-y-4">
          <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Server className="w-4 h-4 text-teal-600" />
            Backend & API Configuration Status
          </h3>

          {health ? (
            <div className="space-y-2.5 text-xs">
              <div className="flex flex-wrap justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200 p-3">
                <span className="text-slate-600">API Endpoint</span>
                <span className="font-mono text-slate-900 break-all">{vayunetraApi.getApiBaseUrl()}</span>
              </div>
              <div className="flex justify-between rounded-xl bg-slate-50 border border-slate-200 p-3">
                <span className="text-slate-600">Database</span>
                <span className="font-semibold text-emerald-700">
                  {health.database_connected ? 'Connected' : 'Disconnected'}
                </span>
              </div>
              <div className="flex justify-between rounded-xl bg-slate-50 border border-slate-200 p-3">
                <span className="text-slate-600">ML Artifact Registry</span>
                <span className="font-semibold text-emerald-700">
                  {health.models_ready ? 'Ready' : 'Not Trained'}
                </span>
              </div>

              <div className="pt-2 font-semibold text-slate-700">External Services</div>
              <pre className="rounded-xl bg-slate-900 text-slate-100 p-3.5 overflow-x-auto text-[11px]">
                {JSON.stringify(health.external_services, null, 2)}
              </pre>
            </div>
          ) : (
            <p className="text-xs text-slate-500">Fetching backend health status...</p>
          )}
        </div>
      </div>
    </div>
  );
}
