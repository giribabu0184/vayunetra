import { useEffect, useState } from 'react';
import { Bell, CheckCircle2, HeartPulse, ShieldAlert } from 'lucide-react';
import { ErrorState, LoadingState } from '../components/StateViews';
import { useAsyncData } from '../hooks/useAsyncData';
import { extractApiError, vayunetraApi } from '../services/apiClient';
import type { LocationConfig, PneCareSettings, RequestedMode } from '../types/api';
import { formatUtcToLocal } from '../utils/formatters';

interface PneCarePageProps {
  location: LocationConfig;
  mode: RequestedMode;
  refreshKey: number;
}

export function PneCarePage({ location, mode, refreshKey }: PneCarePageProps) {
  const {
    data: alertsData,
    loading,
    error,
    reload,
  } = useAsyncData(
    () => vayunetraApi.getPneCareAlerts(location, mode),
    [location.latitude, location.longitude, mode, refreshKey],
  );

  const { data: settingsData } = useAsyncData(
    () => vayunetraApi.getPneCareSettings(),
    [refreshKey],
  );

  const [form, setForm] = useState<PneCareSettings>({
    enabled: true,
    sensitivity_level: 'asthma_sensitive',
    in_app_notifications: true,
    browser_notifications: false,
    pm25_threshold: 60,
    pm10_threshold: 100,
    aqi_threshold: 101,
    alert_on_predicted: true,
  });
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (settingsData) setForm(settingsData);
  }, [settingsData]);

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const updated = await vayunetraApi.savePneCareSettings(form);
      setForm(updated);
      setFeedback('Preferences saved to database.');
      void reload();
    } catch (err) {
      setFeedback(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleBrowserPermission = async (checked: boolean) => {
    if (checked && typeof window !== 'undefined' && 'Notification' in window) {
      const perm = await window.Notification.requestPermission();
      if (perm !== 'granted') {
        setFeedback('Browser notification permission was not granted.');
        setForm((prev) => ({ ...prev, browser_notifications: false }));
        return;
      }
    }
    setForm((prev) => ({ ...prev, browser_notifications: checked }));
  };

  const handleTestAlert = async () => {
    try {
      await vayunetraApi.triggerTestAlert();
      if (
        form.browser_notifications &&
        typeof window !== 'undefined' &&
        'Notification' in window &&
        window.Notification.permission === 'granted'
      ) {
        new window.Notification('VayuNetra PneCare Test', {
          body: 'Test alert confirming browser notification channel is active.',
        });
      }
      setFeedback('Test alert logged to notification history.');
      void reload();
    } catch (err) {
      setFeedback(extractApiError(err));
    }
  };

  const handleMarkRead = async () => {
    await vayunetraApi.markAllAlertsRead();
    void reload();
  };

  if (loading && !alertsData) return <LoadingState label="Evaluating PneCare respiratory guidance..." />;
  if (error && !alertsData) return <ErrorState message={error} onRetry={reload} />;
  if (!alertsData) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
            <HeartPulse className="w-6 h-6 text-cyan-400 shrink-0" />
            PneCare — Preventive Respiratory Guidance
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            Personalized environmental alerts accounting for measured/predicted uncertainty.
          </p>
        </div>

        <span
          className={`px-3.5 py-1.5 rounded-full text-xs font-bold border ${
            alertsData.current_risk_level === 'High'
              ? 'bg-red-100 text-red-900 border-red-300'
              : alertsData.current_risk_level === 'Elevated'
              ? 'bg-amber-100 text-amber-900 border-amber-300'
              : 'bg-emerald-100 text-emerald-800 border-emerald-300'
          }`}
        >
          Current Exposure Risk: {alertsData.current_risk_level}
        </span>
      </div>

      {/* Medical Safety Disclaimer */}
      <div className="rounded-2xl border border-sky-200 bg-sky-50/90 p-4 flex items-start gap-3 text-xs text-sky-950">
        <ShieldAlert className="w-5 h-5 text-sky-700 shrink-0 mt-0.5" />
        <span>{alertsData.medical_disclaimer}</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Sensitivity & Threshold Preferences */}
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <h3 className="text-base font-semibold text-slate-900">Sensitivity & Alert Preferences</h3>

          <label className="min-h-[44px] flex items-center justify-between text-sm cursor-pointer">
            <span className="font-medium text-slate-700">Enable PneCare Monitoring</span>
            <input
              type="checkbox"
              checked={form.enabled}
              onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
              className="w-5 h-5 accent-teal-600"
            />
          </label>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Sensitivity Profile
            </label>
            <select
              value={form.sensitivity_level}
              onChange={(e) =>
                setForm({
                  ...form,
                  sensitivity_level: e.target.value as PneCareSettings['sensitivity_level'],
                })
              }
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 py-2 text-base sm:text-sm bg-white"
            >
              <option value="general">General Public (1.0x threshold)</option>
              <option value="respiratory_sensitive">Respiratory Sensitivity (0.85x threshold)</option>
              <option value="asthma_sensitive">Asthma-Sensitive Profile (0.75x threshold)</option>
              <option value="chronic_lung">Chronic Lung Sensitivity (0.65x threshold)</option>
            </select>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            <div>
              <label className="block text-xs text-slate-500 mb-1">PM2.5 (µg/m³)</label>
              <input
                type="number"
                value={form.pm25_threshold}
                onChange={(e) => setForm({ ...form, pm25_threshold: Number(e.target.value) })}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-2.5 py-1.5 text-base sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">PM10 (µg/m³)</label>
              <input
                type="number"
                value={form.pm10_threshold}
                onChange={(e) => setForm({ ...form, pm10_threshold: Number(e.target.value) })}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-2.5 py-1.5 text-base sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">AQI Limit</label>
              <input
                type="number"
                value={form.aqi_threshold}
                onChange={(e) => setForm({ ...form, aqi_threshold: Number(e.target.value) })}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-2.5 py-1.5 text-base sm:text-sm"
              />
            </div>
          </div>

          <div className="space-y-1 pt-1 text-sm">
            <label className="min-h-[44px] flex items-center justify-between cursor-pointer">
              <span className="text-slate-700">Alert on Next-Hour Predicted Spikes</span>
              <input
                type="checkbox"
                checked={form.alert_on_predicted}
                onChange={(e) => setForm({ ...form, alert_on_predicted: e.target.checked })}
                className="w-5 h-5 accent-teal-600"
              />
            </label>
            <label className="min-h-[44px] flex items-center justify-between cursor-pointer">
              <span className="text-slate-700">Browser Notifications (with permission)</span>
              <input
                type="checkbox"
                checked={form.browser_notifications}
                onChange={(e) => void handleBrowserPermission(e.target.checked)}
                className="w-5 h-5 accent-teal-600"
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              onClick={handleSave}
              disabled={saving}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-forest-800 text-white text-xs font-semibold hover:bg-forest-700 transition disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Preferences'}
            </button>
            <button
              onClick={handleTestAlert}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 transition"
            >
              <Bell className="w-3.5 h-3.5" />
              Send Test Notification
            </button>
          </div>

          {feedback && (
            <p className="text-xs text-teal-700 font-medium flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> {feedback}
            </p>
          )}
        </div>

        {/* Preventive Exposure Guidance */}
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <h3 className="text-base font-semibold text-slate-900">Actionable Preventive Guidance</h3>
          <ul className="space-y-2.5">
            {alertsData.guidance.map((tip, idx) => (
              <li
                key={idx}
                className="rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 text-sm text-slate-700"
              >
                {tip}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Notification History */}
      <div className="glass-card rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900">Notification History</h3>
          <button
            onClick={handleMarkRead}
            className="min-h-[44px] px-2 text-xs font-semibold text-teal-700 hover:underline"
          >
            Mark all as read
          </button>
        </div>

        {alertsData.history.length === 0 ? (
          <p className="text-xs text-slate-500">No notifications generated yet under your active thresholds.</p>
        ) : (
          <div className="space-y-2.5">
            {alertsData.history.map((item) => (
              <div
                key={item.id}
                className={`rounded-xl border p-3.5 text-xs space-y-1 ${
                  item.is_read ? 'bg-slate-50 border-slate-200' : 'bg-amber-50/70 border-amber-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">{item.title}</span>
                  <div className="flex items-center gap-2">
                    <span className="uppercase px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-bold">
                      Basis: {item.basis}
                    </span>
                    <span className="text-slate-500">{formatUtcToLocal(item.created_at)}</span>
                  </div>
                </div>
                <p className="text-slate-700">{item.message}</p>
                {item.uncertainty_note && (
                  <p className="text-[11px] text-slate-500">Uncertainty note: {item.uncertainty_note}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
