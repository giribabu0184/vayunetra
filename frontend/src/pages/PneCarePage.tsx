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
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#F0FDFA] border border-[#99F6E4] text-[#0F766E] flex items-center justify-center shrink-0 mt-0.5">
            <HeartPulse className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#0F172A] tracking-tight">
              PneCare — Preventive Respiratory Guidance
            </h2>
            <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
              Personalized environmental exposure awareness accounting for measured and predicted uncertainty.
            </p>
          </div>
        </div>

        <span
          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border ${
            alertsData.current_risk_level === 'High'
              ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
              : alertsData.current_risk_level === 'Elevated'
              ? 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]'
              : 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]'
          }`}
        >
          Current Exposure Risk: {alertsData.current_risk_level}
        </span>
      </div>

      {/* Non-Medical Preventive Framing Disclaimer */}
      <div className="surface-card rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 flex items-start gap-3 text-xs text-[#334155]">
        <ShieldAlert className="w-5 h-5 text-[#0F766E] shrink-0 mt-0.5" />
        <span className="leading-relaxed">{alertsData.medical_disclaimer}</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Sensitivity & Threshold Preferences */}
        <div className="surface-card rounded-2xl p-5 space-y-4">
          <h3 className="text-base font-semibold text-[#0F172A]">Sensitivity & Alert Preferences</h3>

          <label className="min-h-[44px] flex items-center justify-between text-sm cursor-pointer">
            <span className="font-medium text-[#334155]">Enable PneCare Monitoring</span>
            <input
              type="checkbox"
              checked={form.enabled}
              onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
              className="w-5 h-5 accent-[#0F766E]"
            />
          </label>

          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1.5">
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
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 py-2 text-base sm:text-sm bg-white text-[#0F172A] focus:outline-none focus:border-[#0F766E]"
            >
              <option value="general">General Public (1.0x threshold)</option>
              <option value="respiratory_sensitive">Respiratory Sensitivity (0.85x threshold)</option>
              <option value="asthma_sensitive">Asthma-Sensitive Profile (0.75x threshold)</option>
              <option value="chronic_lung">Chronic Lung Sensitivity (0.65x threshold)</option>
            </select>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            <div>
              <label className="block text-xs text-[#64748B] mb-1">PM2.5 (µg/m³)</label>
              <input
                type="number"
                value={form.pm25_threshold}
                onChange={(e) => setForm({ ...form, pm25_threshold: Number(e.target.value) })}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-2.5 py-1.5 text-base sm:text-sm font-mono tabular-nums bg-white focus:outline-none focus:border-[#0F766E]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#64748B] mb-1">PM10 (µg/m³)</label>
              <input
                type="number"
                value={form.pm10_threshold}
                onChange={(e) => setForm({ ...form, pm10_threshold: Number(e.target.value) })}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-2.5 py-1.5 text-base sm:text-sm font-mono tabular-nums bg-white focus:outline-none focus:border-[#0F766E]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#64748B] mb-1">AQI Limit</label>
              <input
                type="number"
                value={form.aqi_threshold}
                onChange={(e) => setForm({ ...form, aqi_threshold: Number(e.target.value) })}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-2.5 py-1.5 text-base sm:text-sm font-mono tabular-nums bg-white focus:outline-none focus:border-[#0F766E]"
              />
            </div>
          </div>

          <div className="space-y-1 pt-1 text-sm">
            <label className="min-h-[44px] flex items-center justify-between cursor-pointer">
              <span className="text-[#334155]">Alert on Next-Hour Predicted Spikes</span>
              <input
                type="checkbox"
                checked={form.alert_on_predicted}
                onChange={(e) => setForm({ ...form, alert_on_predicted: e.target.checked })}
                className="w-5 h-5 accent-[#0F766E]"
              />
            </label>
            <label className="min-h-[44px] flex items-center justify-between cursor-pointer">
              <span className="text-[#334155]">Browser Notifications (with permission)</span>
              <input
                type="checkbox"
                checked={form.browser_notifications}
                onChange={(e) => void handleBrowserPermission(e.target.checked)}
                className="w-5 h-5 accent-[#0F766E]"
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              onClick={handleSave}
              disabled={saving}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] transition disabled:opacity-60 shadow-sm"
            >
              {saving ? 'Saving...' : 'Save Preferences'}
            </button>
            <button
              onClick={handleTestAlert}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white text-[#334155] text-xs font-semibold hover:bg-slate-50 transition"
            >
              <Bell className="w-3.5 h-3.5 text-[#475569]" />
              Send Test Notification
            </button>
          </div>

          {feedback && (
            <p className="text-xs text-[#0F766E] font-medium flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> {feedback}
            </p>
          )}
        </div>

        {/* Preventive Exposure Guidance */}
        <div className="surface-card rounded-2xl p-5 space-y-4">
          <h3 className="text-base font-semibold text-[#0F172A]">Actionable Preventive Guidance</h3>
          <ul className="space-y-2.5">
            {alertsData.guidance.map((tip, idx) => (
              <li
                key={idx}
                className="rounded-xl bg-slate-50/90 border border-slate-200/80 px-3.5 py-3 text-sm text-[#334155] leading-relaxed"
              >
                {tip}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Notification History */}
      <div className="surface-card rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-[#0F172A]">Notification History</h3>
          <button
            onClick={handleMarkRead}
            className="min-h-[44px] px-2 text-xs font-semibold text-[#0F766E] hover:underline"
          >
            Mark all as read
          </button>
        </div>

        {alertsData.history.length === 0 ? (
          <p className="text-xs text-[#64748B]">
            No notifications generated yet under your active thresholds.
          </p>
        ) : (
          <div className="space-y-2.5">
            {alertsData.history.map((item) => (
              <div
                key={item.id}
                className={`rounded-xl border p-3.5 text-xs space-y-1.5 ${
                  item.is_read
                    ? 'bg-slate-50/80 border-slate-200'
                    : 'bg-[#FFFBEB] border-[#FDE68A]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[#0F172A]">{item.title}</span>
                  <div className="flex items-center gap-2">
                    <span className="uppercase px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-semibold text-[#475569]">
                      Basis: {item.basis}
                    </span>
                    <span className="font-mono tabular-nums text-[#64748B]">
                      {formatUtcToLocal(item.created_at)}
                    </span>
                  </div>
                </div>
                <p className="text-[#334155]">{item.message}</p>
                {item.uncertainty_note && (
                  <p className="text-[11px] text-[#64748B]">
                    Uncertainty note: {item.uncertainty_note}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
