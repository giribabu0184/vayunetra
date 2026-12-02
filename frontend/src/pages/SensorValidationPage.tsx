import { useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Cpu, Download, Send } from 'lucide-react';
import { MetricCard } from '../components/MetricCard';
import { ErrorState, LoadingState } from '../components/StateViews';
import { useAsyncData } from '../hooks/useAsyncData';
import { extractApiError, vayunetraApi } from '../services/apiClient';
import type { LocationConfig } from '../types/api';
import { formatHourShort, formatUtcToLocal } from '../utils/formatters';

interface SensorValidationPageProps {
  location: LocationConfig;
  refreshKey: number;
}

export function SensorValidationPage({ location, refreshKey }: SensorValidationPageProps) {
  const {
    data: devicesData,
    loading,
    error,
    reload: reloadDevices,
  } = useAsyncData(() => vayunetraApi.getLatestSensors(), [refreshKey]);

  const { data: historyData, reload: reloadHistory } = useAsyncData(
    () => vayunetraApi.getSensorHistory(),
    [refreshKey],
  );

  const { data: valData, reload: reloadVal } = useAsyncData(
    () => vayunetraApi.getSensorValidation(35),
    [refreshKey],
  );

  const [deviceId, setDeviceId] = useState('VAYUNETRA_SENSOR_01');
  const [pm25, setPm25] = useState(35.2);
  const [pm10, setPm10] = useState(58.4);
  const [temp, setTemp] = useState(30.1);
  const [humidity, setHumidity] = useState(62.0);
  const [submitMsg, setSubmitMsg] = useState<string | null>(null);

  const handleIngest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitMsg(null);
    try {
      // Align timestamp with next-hour prediction window or current UTC hour for validation testing
      const nowIso = new Date().toISOString();
      const res = await vayunetraApi.ingestSensorObservation({
        device_id: deviceId,
        timestamp: nowIso,
        latitude: location.latitude,
        longitude: location.longitude,
        pm25,
        pm10,
        temperature: temp,
        humidity,
      });
      setSubmitMsg(`Observation ${res.status} for ${res.device_id} at ${res.timestamp}`);
      void reloadDevices();
      void reloadHistory();
      void reloadVal();
    } catch (err) {
      setSubmitMsg(extractApiError(err));
    }
  };

  if (loading && !devicesData) return <LoadingState label="Loading sensor telemetry and validation metrics..." />;
  if (error && !devicesData) return <ErrorState message={error} onRetry={reloadDevices} />;

  const chartRows = (historyData?.observations ?? []).map((o) => ({
    time: formatHourShort(o.timestamp),
    pm25: o.pm25,
    pm10: o.pm10,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
            <Cpu className="w-6 h-6 text-cyan-400 shrink-0" />
            Low-Cost Sensor Integration & Validation
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            Ingests ESP32/PMS5003 telemetry and evaluates ML accuracy using timestamp-matched pairs.
          </p>
        </div>

        <a
          href={vayunetraApi.getValidationCsvUrl(35)}
          download="vayunethra_sensor_validation.csv"
          className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold hover:bg-emerald-400 transition"
        >
          <Download className="w-4 h-4" />
          Download Validation CSV
        </a>
      </div>

      {valData && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <strong>Hardware Calibration Note:</strong> {valData.calibration_disclaimer}
        </div>
      )}

      {/* Validation KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Matched Pairs (±35m)"
          value={String(valData?.matched_pairs ?? 0)}
          subtitle="Timestamp-aligned sensor vs forecast"
        />
        <MetricCard
          title="PM2.5 Sensor MAE / RMSE"
          value={valData?.pm25_mae !== null && valData?.pm25_mae !== undefined ? `${valData.pm25_mae}` : 'N/A'}
          unit="µg/m³"
          subtitle={`RMSE: ${valData?.pm25_rmse ?? 'N/A'} µg/m³`}
        />
        <MetricCard
          title="PM10 Sensor MAE / RMSE"
          value={valData?.pm10_mae !== null && valData?.pm10_mae !== undefined ? `${valData.pm10_mae}` : 'N/A'}
          unit="µg/m³"
          subtitle={`RMSE: ${valData?.pm10_rmse ?? 'N/A'} µg/m³`}
        />
        <MetricCard
          title="Conformal Interval Coverage"
          value={
            valData?.pm25_interval_coverage_pct !== null && valData?.pm25_interval_coverage_pct !== undefined
              ? `${valData.pm25_interval_coverage_pct}%`
              : 'N/A'
          }
          subtitle={`PM10 Coverage: ${valData?.pm10_interval_coverage_pct ?? 'N/A'}%`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Test Sensor Payload Ingestion Form */}
        <form onSubmit={handleIngest} className="glass-card rounded-2xl p-4 sm:p-5 space-y-3 min-w-0">
          <h3 className="text-sm font-semibold text-slate-900">Ingest Prototype Sensor Reading</h3>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Device ID</label>
            <input
              type="text"
              value={deviceId}
              onChange={(e) => setDeviceId(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 py-1.5 text-base sm:text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs text-slate-500 mb-1">PM2.5 (µg/m³)</label>
              <input
                type="number"
                step="0.1"
                value={pm25}
                onChange={(e) => setPm25(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 py-1.5 text-base sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">PM10 (µg/m³)</label>
              <input
                type="number"
                step="0.1"
                value={pm10}
                onChange={(e) => setPm10(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 py-1.5 text-base sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Temp (°C)</label>
              <input
                type="number"
                step="0.1"
                value={temp}
                onChange={(e) => setTemp(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 py-1.5 text-base sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Humidity (%)</label>
              <input
                type="number"
                step="0.1"
                value={humidity}
                onChange={(e) => setHumidity(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 py-1.5 text-base sm:text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 transition"
          >
            <Send className="w-3.5 h-3.5" />
            Submit Sensor Observation
          </button>

          {submitMsg && <p className="text-xs text-slate-700 bg-slate-50 p-2 rounded-lg">{submitMsg}</p>}
        </form>

        {/* Registered Devices & Chart */}
        <div className="glass-card rounded-2xl p-4 sm:p-5 lg:col-span-2 space-y-4 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">Registered Sensor Nodes</h3>
            <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 text-[11px] font-semibold">
              Prototype Sensor Telemetry
            </span>
          </div>
          {(devicesData?.devices.length ?? 0) === 0 ? (
            <p className="text-xs text-slate-500">
              No sensor devices have communicated yet. Use the ingestion endpoint or form to register a node.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {devicesData?.devices.map((dev) => (
                <div key={dev.device_id} className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
                  <div className="flex justify-between items-center gap-2">
                    <span className="font-bold text-slate-900 truncate">{dev.device_id}</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold shrink-0">
                      Prototype Sensor · {dev.status}
                    </span>
                  </div>
                  <div className="text-slate-600">
                    PM2.5: <strong>{dev.latest_pm25 ?? '—'}</strong> · PM10:{' '}
                    <strong>{dev.latest_pm10 ?? '—'}</strong> µg/m³
                  </div>
                  <div className="text-slate-500">Last seen: {formatUtcToLocal(dev.last_seen_at)}</div>
                </div>
              ))}
            </div>
          )}

          {chartRows.length > 0 && (
            <div className="h-[224px] w-full min-w-0 pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartRows}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="time" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="pm25" name="Sensor PM2.5" stroke="#0D9488" strokeWidth={2} />
                  <Line type="monotone" dataKey="pm10" name="Sensor PM10" stroke="#2563EB" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
