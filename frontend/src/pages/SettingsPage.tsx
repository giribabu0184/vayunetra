import { useState } from 'react';
import { CheckCircle2, MapPin, Server, Settings as SettingsIcon } from 'lucide-react';
import { useAsyncData } from '../hooks/useAsyncData';
import { vayunetraApi } from '../services/apiClient';
import type { LocationConfig, RequestedMode } from '../types/api';

interface SettingsPageProps {
  location: LocationConfig;
  onChangeLocation: (loc: LocationConfig) => void;
  mode: RequestedMode;
  onChangeMode: (mode: RequestedMode) => void;
  refreshKey: number;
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
}: SettingsPageProps) {
  const { data: health } = useAsyncData(() => vayunetraApi.getHealth(), [refreshKey]);

  const [name, setName] = useState(location.name);
  const [lat, setLat] = useState(location.latitude);
  const [lon, setLon] = useState(location.longitude);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const handleApplyLocation = (e: React.FormEvent) => {
    e.preventDefault();
    onChangeLocation({ name, latitude: lat, longitude: lon });
    setSavedMsg(`Active target location updated to ${name} (${lat}, ${lon}).`);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <SettingsIcon className="w-6 h-6 text-teal-600" />
          System Settings & External Service Status
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          Configure target monitoring coordinates, data source mode, and inspect backend health.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Location Configuration */}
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
                className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700 hover:bg-teal-50 hover:border-teal-300 transition"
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
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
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
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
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
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-500 mb-1">Data Mode Preference</label>
            <select
              value={mode}
              onChange={(e) => onChangeMode(e.target.value as RequestedMode)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
            >
              <option value="auto">Auto (Live External APIs + Explicit Fallback)</option>
              <option value="real">Real Only (Strict External Sources)</option>
              <option value="synthetic">Synthetic Demonstration Mode</option>
            </select>
          </div>

          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-forest-800 text-white text-xs font-semibold hover:bg-forest-700 transition"
          >
            Apply Coordinates
          </button>

          {savedMsg && (
            <p className="text-xs text-teal-700 font-medium flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> {savedMsg}
            </p>
          )}
        </form>

        {/* Backend & External API Status */}
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Server className="w-4 h-4 text-teal-600" />
            Backend & API Configuration Status
          </h3>

          {health ? (
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between rounded-xl bg-slate-50 border border-slate-200 p-3">
                <span className="text-slate-600">API Endpoint</span>
                <span className="font-mono text-slate-900">{vayunetraApi.getApiBaseUrl()}</span>
              </div>
              <div className="flex justify-between rounded-xl bg-slate-50 border border-slate-200 p-3">
                <span className="text-slate-600">SQLite Database</span>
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
